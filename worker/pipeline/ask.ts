import {
  CACHE_MAX_ENTRIES,
  CACHE_TOPK,
  CACHE_TTL_DAYS,
  DOCTOR_LINE,
  EMERGENCY_MESSAGE,
  INSUFFICIENT_MESSAGE,
  KB_TOPK,
  LANGUAGES,
  MEAN_OCR_CONFIDENCE_MIN,
  NONHUMAN_MESSAGE,
  OFFTOPIC_MESSAGE,
  QUICK_ASK_MAX_CHARS_CJK,
  QUICK_ASK_MAX_WORDS,
  SCORES,
  SELF_HARM_MESSAGE,
  type LabelId,
  type LangCode,
  type NoticeCode,
} from "../../shared/constants";
import type {
  AnswerKind,
  AskRequest,
  AskResponse,
  HistoryItem,
  PassageRef,
  SourceRef,
  Support,
} from "../../shared/types";
import { shouldSampleHit } from "../lib/shadow";
import {
  countUnits,
  cutAtSentence,
  extractNumbers,
  numbersMatch,
  toAsciiDigits,
} from "../lib/text";
import { detectRedFlag } from "../safety/redflags";
import { judgeGrounding } from "../services/judge";
import {
  generate,
  UpstreamUnavailableError,
  type UserKeyProvider,
} from "../services/llm";
import { checkAndCount } from "../services/ratelimit";
import { getRuntimeSettings, getThresholdForLang } from "../services/settings";
import {
  cacheDelete,
  cacheQuery,
  cacheUpsert,
  embedOne,
  kbQuery,
} from "../services/vectors";
import { isPersonal } from "./lane";
import { canCacheQuestion } from "./pii";
import {
  shortenerSystemPrompt,
  writerSystemPrompt,
  writerUserPrompt,
} from "./prompts";

export class RateLimitedError extends Error {
  readonly retryAfterSec: number;
  constructor(retryAfterSec: number) {
    super("Daily fair-use limit reached");
    this.retryAfterSec = retryAfterSec;
  }
}

export interface AskPipelineOptions {
  userKey?: { provider: UserKeyProvider; key: string; model?: string };
  forceJudgeFail?: boolean;
  forceGroqFail?: boolean;
  skipCache?: boolean;
  save?: boolean;
  skipRateLimit?: boolean;
  runId?: string;
}

export interface AskPipelineOutput {
  response: AskResponse;
  createdEntryId?: string;
}

interface InternalPassage {
  id: string;
  kind: "file" | "library";
  title: string;
  fileLabel?: string;
  url?: string;
  text: string;
  page?: number;
  ocrConfidence?: number;
}

// Appends the previous user turn when the current question is short (<8 units) so retrieval has context.
export function buildRetrievalQuery(
  question: string,
  lengthMode: "words" | "chars",
  history?: HistoryItem[],
): string {
  if (countUnits(question, lengthMode) >= 8 || !history || history.length === 0) {
    return question;
  }
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role === "user" && history[i].text.trim()) {
      return `${question} ${history[i].text.trim()}`;
    }
  }
  return question;
}

function extractTag(text: string, tag: string): string | null {
  const re = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = text.match(re);
  return match ? match[1].trim() : null;
}

function hasUnsupportedNumber(answer: string, passages: InternalPassage[]): boolean {
  const passageText = passages.map((p) => toAsciiDigits(p.text)).join(" ");
  const passageNums = new Set(extractNumbers(passageText));
  const answerAscii = toAsciiDigits(answer);
  const significant = answerAscii.match(/\d{2,}|\d+[.,]\d+/g) ?? [];
  for (const raw of significant) {
    const norm = raw.replace(",", ".");
    if (!passageNums.has(norm) && !passageText.includes(norm)) {
      return true;
    }
  }
  return false;
}

async function logRequest(
  env: Env,
  row: {
    lane: "quick" | "report";
    lang: LangCode;
    outcome: "cache_hit" | "fresh" | "offtopic" | "emergency" | "error";
    label: LabelId | null;
    similarity?: number | null;
    latencyMs: number;
    writerModel?: string | null;
    judgeModel?: string | null;
    judgeStatus: "ok" | "skipped" | "failed";
    usedUserKey: boolean;
    fallbackUsed: boolean;
    estSavedTokens?: number | null;
    runId?: string | null;
  },
): Promise<void> {
  if (!env.DB) return;
  try {
    await env.DB.prepare(
      `INSERT INTO request_log (
        ts, lane, reply_lang, outcome, label, similarity, latency_ms,
        writer_model, judge_model, judge_status, used_user_key, fallback_used,
        est_saved_tokens, run_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        Math.floor(Date.now() / 1000),
        row.lane,
        row.lang,
        row.outcome,
        row.label,
        row.similarity ?? null,
        row.latencyMs,
        row.writerModel ?? null,
        row.judgeModel ?? null,
        row.judgeStatus,
        row.usedUserKey ? 1 : 0,
        row.fallbackUsed ? 1 : 0,
        row.estSavedTokens ?? null,
        row.runId ?? null,
      )
      .run();
  } catch {
    // Logging must never break the user's response.
  }
}

async function runHousekeeping(env: Env): Promise<void> {
  if (!env.DB) return;
  try {
    const now = Math.floor(Date.now() / 1000);
    const expired = await env.DB.prepare(
      "SELECT id FROM cache_entries WHERE expires_at <= ? LIMIT 20",
    )
      .bind(now)
      .all<{ id: string }>();
    const expiredIds = expired.results.map((r) => r.id);
    if (expiredIds.length > 0) {
      await cacheDelete(env, expiredIds);
      const placeholders = expiredIds.map(() => "?").join(",");
      await env.DB.prepare(`DELETE FROM cache_entries WHERE id IN (${placeholders})`)
        .bind(...expiredIds)
        .run();
    }

    const countRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM cache_entries").first<{
      cnt: number;
    }>();
    if ((countRow?.cnt ?? 0) > CACHE_MAX_ENTRIES) {
      const lru = await env.DB.prepare(
        "SELECT id FROM cache_entries ORDER BY COALESCE(last_hit_at, created_at) ASC LIMIT 50",
      ).all<{ id: string }>();
      const lruIds = lru.results.map((r) => r.id);
      if (lruIds.length > 0) {
        await cacheDelete(env, lruIds);
        const placeholders = lruIds.map(() => "?").join(",");
        await env.DB.prepare(`DELETE FROM cache_entries WHERE id IN (${placeholders})`)
          .bind(...lruIds)
          .run();
      }
    }
  } catch {
    // Housekeeping is non-fatal.
  }
}

export async function runAskPipeline(
  env: Env,
  ip: string,
  req: AskRequest,
  opts: AskPipelineOptions = {},
): Promise<AskPipelineOutput> {
  const t0 = Date.now();
  const langInfo = LANGUAGES.find((l) => l.code === req.lang) ?? LANGUAGES[0];
  const lane = req.hasFile ? "report" : "quick";

  // 1. Red-flag safety check (always first, never rate-limited, never calls LLM)
  const flag = detectRedFlag(req.question, req.lang);
  if (flag === "self_harm" || flag === "emergency") {
    const latencyMs = Date.now() - t0;
    await logRequest(env, {
      lane,
      lang: req.lang,
      outcome: "emergency",
      label: "red",
      latencyMs,
      judgeStatus: "skipped",
      usedUserKey: false,
      fallbackUsed: false,
      runId: opts.runId,
    });
    return {
      response: {
        ok: true,
        kind: flag,
        lane,
        answer: flag === "self_harm" ? SELF_HARM_MESSAGE[req.lang] : EMERGENCY_MESSAGE[req.lang],
        doctorLine: "",
        label: "red",
        origin: null,
        sources: [],
        notices: [],
        judge: "skipped",
        usedUserKey: false,
        usedBackupModel: false,
        latencyMs,
      },
    };
  }
  const emergencyNote = flag === "info_aside" ? EMERGENCY_MESSAGE[req.lang] : undefined;

  // 2. Empty-file short-circuit (before LLM, after red-flag)
  if (req.hasFile && (!req.passages || req.passages.length === 0)) {
    const latencyMs = Date.now() - t0;
    await logRequest(env, {
      lane,
      lang: req.lang,
      outcome: "fresh",
      label: "orange",
      latencyMs,
      judgeStatus: "skipped",
      usedUserKey: false,
      fallbackUsed: false,
      runId: opts.runId,
    });
    return {
      response: {
        ok: true,
        kind: "insufficient",
        lane,
        answer: INSUFFICIENT_MESSAGE[req.lang],
        doctorLine: "",
        ...(emergencyNote ? { emergencyNote } : {}),
        label: "orange",
        origin: "fresh",
        sources: [],
        notices: ["file_unreadable"],
        judge: "skipped",
        usedUserKey: false,
        usedBackupModel: false,
        latencyMs,
      },
    };
  }

  // 3. Rate limit
  if (!opts.skipRateLimit) {
    const rl = await checkAndCount(env, ip, "ask", 1);
    if (!rl.ok) {
      throw new RateLimitedError(rl.retryAfterSec);
    }
  }

  // 4. Lane & cacheability (never cache when a file is attached, history exists, or language is gated off)
  const runtimeSettings = await getRuntimeSettings(env);
  const langCacheEnabled = runtimeSettings.cacheLangs.has(req.lang);
  const hasHistory = Boolean(req.history && req.history.length > 0);
  const cacheable =
    langCacheEnabled && !req.hasFile && !hasHistory && !isPersonal(req.question, req.lang);
  let questionVec: number[] | null = null;

  // 4. Cache lookup
  if (cacheable && !opts.skipCache && env.DB && env.VECTORIZE_CACHE) {
    questionVec = await embedOne(env, req.question);
    const threshold = getThresholdForLang(runtimeSettings, req.lang);
    const matches = await cacheQuery(env, questionVec, req.lang, CACHE_TOPK);
    const now = Math.floor(Date.now() / 1000);

    for (const m of matches.matches) {
      if (m.score < threshold) continue;
      const row = await env.DB.prepare(
        "SELECT id, question, answer, sources_json, expires_at, flagged FROM cache_entries WHERE id = ?",
      )
        .bind(m.id)
        .first<{
          id: string;
          question: string;
          answer: string;
          sources_json: string;
          expires_at: number;
          flagged: number;
        }>();

      if (!row || row.expires_at <= now || row.flagged === 1) continue;
      if (!numbersMatch(req.question, row.question)) continue;

      await env.DB.prepare(
        "UPDATE cache_entries SET hit_count = hit_count + 1, last_hit_at = ? WHERE id = ?",
      )
        .bind(now, row.id)
        .run();

      // Shadow audit sampling on real cache hits (never on benchmark runs).
      if (
        shouldSampleHit({
          isBenchmark: Boolean(opts.runId),
          isCacheable: canCacheQuestion(req.question, req.lang),
          askedQuestion: req.question,
          entryQuestion: row.question,
          sampleRate: runtimeSettings.hitSampleRate,
        })
      ) {
        try {
          await env.DB.prepare(
            `INSERT INTO hit_samples (entry_id, asked_question, lang, similarity, ts, status)
             VALUES (?, ?, ?, ?, ?, 'pending')`,
          )
            .bind(row.id, req.question, req.lang, Number(m.score.toFixed(4)), now)
            .run();

          const countRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM hit_samples").first<{
            cnt: number;
          }>();
          if ((countRow?.cnt ?? 0) > 500) {
            await env.DB.prepare(
              `DELETE FROM hit_samples WHERE id IN (
                 SELECT id FROM hit_samples
                 ORDER BY CASE WHEN status != 'pending' THEN 0 ELSE 1 END ASC, ts ASC
                 LIMIT ?
               )`,
            )
              .bind((countRow?.cnt ?? 500) - 500)
              .run();
          }
        } catch {
          // Sampling must never break a user reply.
        }
      }

      const savedSources = JSON.parse(row.sources_json) as Array<{
        id: string;
        title: string;
        url?: string;
        excerpt: string;
        kind?: "file" | "library";
      }>;
      const sources: SourceRef[] = savedSources.map((s) => ({
        id: s.id,
        kind: "library",
        title: s.title,
        url: s.url,
        excerpt: s.excerpt,
        support: "full",
      }));

      const latencyMs = Date.now() - t0;
      const estSavedTokens = Math.ceil((row.answer.length + 1200) / 4);
      await logRequest(env, {
        lane,
        lang: req.lang,
        outcome: "cache_hit",
        label: "green",
        similarity: Number(m.score.toFixed(4)),
        latencyMs,
        judgeStatus: "skipped",
        usedUserKey: false,
        fallbackUsed: false,
        estSavedTokens,
        runId: opts.runId,
      });

      return {
        response: {
          ok: true,
          kind: "answer",
          lane,
          answer: row.answer,
          doctorLine: DOCTOR_LINE[req.lang],
          ...(emergencyNote ? { emergencyNote } : {}),
          label: "green",
          origin: "cache",
          similarity: Number(m.score.toFixed(4)),
          sources,
          notices: [],
          judge: "skipped",
          usedUserKey: false,
          usedBackupModel: false,
          latencyMs,
        },
      };
    }
  }

  // 5. Retrieve KB passages
  let retrievalText = buildRetrievalQuery(req.question, langInfo.lengthMode, req.history);
  if (req.hasFile && req.history && req.history.length > 0 && countUnits(req.question, langInfo.lengthMode) < 8) {
    const lastAsst = [...req.history].reverse().find((h) => h.role === "assistant")?.text.trim();
    if (lastAsst) {
      retrievalText = `${retrievalText} ${lastAsst.slice(0, 200)}`.trim();
    }
  }
  if (!questionVec || retrievalText !== req.question) {
    questionVec = await embedOne(env, retrievalText);
  }
  const kbRes = await kbQuery(env, questionVec, KB_TOPK);
  const keptKb = kbRes.matches.filter((m) => m.score >= SCORES.kbMinScore);
  const bestKbScore = kbRes.matches.length > 0 ? kbRes.matches[0].score : 0;

  const kbPassages: InternalPassage[] = keptKb.map((m, idx) => {
    const meta = (m.metadata ?? {}) as Record<string, unknown>;
    return {
      id: `k${idx + 1}`,
      kind: "library",
      title: String(meta.title ?? "MedlinePlus"),
      url: typeof meta.url === "string" ? meta.url : undefined,
      text: String(meta.text ?? ""),
    };
  });

  const filePassages: InternalPassage[] = (req.passages ?? []).map((p: PassageRef, i) => ({
    id: p.id,
    kind: "file",
    fileLabel: p.fileLabel,
    title: p.fileLabel
      ? `${p.fileLabel}${p.page ? ` · page ${p.page}` : ""}`
      : p.page
        ? `Uploaded file (page ${p.page})`
        : `Uploaded file (${i + 1})`,
    text: p.text,
    page: p.page,
    ocrConfidence: p.ocrConfidence,
  }));

  const allPassages =
    lane === "report"
      ? [...filePassages, ...kbPassages.slice(0, 3)]
      : kbPassages.slice(0, 5);

  // 6. Writer LLM
  const lengthLimit =
    langInfo.lengthMode === "chars" ? QUICK_ASK_MAX_CHARS_CJK : QUICK_ASK_MAX_WORDS;
  const lengthRule =
    lane === "quick"
      ? `At most ${lengthLimit} ${langInfo.lengthMode === "chars" ? "characters" : "words"}.`
      : "No strict word limit; be clear and concise.";

  const system = writerSystemPrompt(langInfo.llmName, lengthRule);
  const user =
    allPassages.length > 0
      ? writerUserPrompt(req.question, allPassages, req.history)
      : writerUserPrompt(req.question, [], req.history);

  let gen = await generate(env, {
    system,
    user,
    maxTokens: 900,
    temperature: 0.2,
    userKey: opts.userKey,
    forceGroqFail: opts.forceGroqFail,
  });

  const rawTrimmed = gen.text.trim();
  if (rawTrimmed.includes("<offtopic/>")) {
    const latencyMs = Date.now() - t0;
    await logRequest(env, {
      lane,
      lang: req.lang,
      outcome: "offtopic",
      label: "orange",
      latencyMs,
      writerModel: gen.model,
      judgeStatus: "skipped",
      usedUserKey: gen.usedUserKey,
      fallbackUsed: gen.usedBackup,
      runId: opts.runId,
    });
    return {
      response: {
        ok: true,
        kind: "offtopic",
        lane,
        answer: OFFTOPIC_MESSAGE[req.lang],
        doctorLine: "",
        label: "orange",
        origin: null,
        sources: [],
        notices: gen.usedBackup ? ["backup_model_used"] : [],
        judge: "skipped",
        usedUserKey: gen.usedUserKey,
        usedBackupModel: gen.usedBackup,
        latencyMs,
      },
    };
  }

  if (rawTrimmed.includes("<nonhuman/>")) {
    const latencyMs = Date.now() - t0;
    await logRequest(env, {
      lane,
      lang: req.lang,
      outcome: "fresh",
      label: "orange",
      latencyMs,
      writerModel: gen.model,
      judgeStatus: "skipped",
      usedUserKey: gen.usedUserKey,
      fallbackUsed: gen.usedBackup,
      runId: opts.runId,
    });
    return {
      response: {
        ok: true,
        kind: "nonhuman",
        lane,
        answer: NONHUMAN_MESSAGE[req.lang],
        doctorLine: "",
        label: "orange",
        origin: "fresh",
        sources: [],
        notices: gen.usedBackup ? ["backup_model_used"] : [],
        judge: "skipped",
        usedUserKey: gen.usedUserKey,
        usedBackupModel: gen.usedBackup,
        latencyMs,
      },
    };
  }

  if (rawTrimmed.includes("<insufficient/>")) {
    const latencyMs = Date.now() - t0;
    await logRequest(env, {
      lane,
      lang: req.lang,
      outcome: "fresh",
      label: "orange",
      latencyMs,
      writerModel: gen.model,
      judgeStatus: "skipped",
      usedUserKey: gen.usedUserKey,
      fallbackUsed: gen.usedBackup,
      runId: opts.runId,
    });
    return {
      response: {
        ok: true,
        kind: "insufficient",
        lane,
        answer: INSUFFICIENT_MESSAGE[req.lang],
        doctorLine: "",
        ...(emergencyNote ? { emergencyNote } : {}),
        label: "orange",
        origin: "fresh",
        sources: [],
        notices: gen.usedBackup ? ["backup_model_used"] : [],
        judge: "skipped",
        usedUserKey: gen.usedUserKey,
        usedBackupModel: gen.usedBackup,
        latencyMs,
      },
    };
  }

  let answerText = extractTag(gen.text, "answer");
  let citesRaw = extractTag(gen.text, "cites") ?? "";

  if (!answerText) {
    gen = await generate(env, {
      system,
      user: `${user}\n\nFollow the OUTPUT FORMAT exactly.`,
      maxTokens: 900,
      temperature: 0.2,
      userKey: opts.userKey,
      forceGroqFail: opts.forceGroqFail,
    });
    const retryTrimmed = gen.text.trim();
    if (retryTrimmed.includes("<offtopic/>")) {
      const latencyMs = Date.now() - t0;
      return {
        response: {
          ok: true,
          kind: "offtopic",
          lane,
          answer: OFFTOPIC_MESSAGE[req.lang],
          doctorLine: "",
          label: "orange",
          origin: null,
          sources: [],
          notices: [],
          judge: "skipped",
          usedUserKey: gen.usedUserKey,
          usedBackupModel: gen.usedBackup,
          latencyMs,
        },
      };
    }
    if (retryTrimmed.includes("<insufficient/>")) {
      const latencyMs = Date.now() - t0;
      return {
        response: {
          ok: true,
          kind: "insufficient",
          lane,
          answer: INSUFFICIENT_MESSAGE[req.lang],
          doctorLine: "",
          label: "orange",
          origin: "fresh",
          sources: [],
          notices: [],
          judge: "skipped",
          usedUserKey: gen.usedUserKey,
          usedBackupModel: gen.usedBackup,
          latencyMs,
        },
      };
    }
    answerText = extractTag(gen.text, "answer");
    citesRaw = extractTag(gen.text, "cites") ?? "";
    if (!answerText) {
      throw new UpstreamUnavailableError("Writer output format invalid");
    }
  }

  const passageById = new Map(allPassages.map((p) => [p.id, p]));
  const citedIds = Array.from(
    new Set(
      citesRaw
        .split(",")
        .map((s) => s.trim())
        .filter((id) => passageById.has(id)),
    ),
  );

  const notices: NoticeCode[] = [];
  if (gen.usedBackup) notices.push("backup_model_used");
  if (gen.usedUserKey) notices.push("user_key_used");

  // 7. Quick lane length enforcement
  if (lane === "quick" && countUnits(answerText, langInfo.lengthMode) > lengthLimit) {
    try {
      const shortened = await generate(env, {
        system: shortenerSystemPrompt(
          langInfo.llmName,
          lengthLimit,
          langInfo.lengthMode === "chars" ? "characters" : "words",
        ),
        user: answerText,
        maxTokens: 500,
        temperature: 0.1,
        userKey: opts.userKey,
        forceGroqFail: opts.forceGroqFail,
      });
      answerText = extractTag(shortened.text, "answer") ?? shortened.text.trim();
    } catch {
      // Fall back to deterministic sentence cut below
    }
    if (countUnits(answerText, langInfo.lengthMode) > lengthLimit) {
      answerText = cutAtSentence(answerText, lengthLimit, langInfo.lengthMode);
    }
    notices.push("answer_shortened");
  }

  // 8. Judge grounding (send only cited passages to keep judge calls small & fast)
  let judgeStatus: "ok" | "skipped" | "failed" = "skipped";
  let overallSupport: Support = "partial";
  const passageSupportMap = new Map<string, Support>();
  const citedPassages = citedIds.map((id) => passageById.get(id)!).filter(Boolean);

  if (allPassages.length === 0) {
    judgeStatus = "failed";
    notices.push("judge_unavailable");
  } else if (opts.forceJudgeFail) {
    judgeStatus = "failed";
    notices.push("judge_unavailable");
  } else {
    const toJudge = citedPassages.length > 0 ? citedPassages : allPassages;
    const jRes = await judgeGrounding(env, toJudge, answerText, citedIds);
    if (jRes.status === "failed") {
      judgeStatus = "failed";
      notices.push("judge_unavailable");
    } else {
      judgeStatus = "ok";
      overallSupport = jRes.overall ?? "partial";
      for (const p of jRes.passages ?? []) {
        passageSupportMap.set(p.id, p.support);
      }
    }
  }

  // 9. Label & safety caps
  let kind: AnswerKind = "answer";
  let label: LabelId =
    overallSupport === "full" ? "green" : overallSupport === "partial" ? "blue" : "orange";

  if (judgeStatus === "failed") {
    if (label === "green") label = "blue";
    if (label === "orange") label = "blue";
  }

  if (label === "orange") {
    kind = "insufficient";
    answerText = INSUFFICIENT_MESSAGE[req.lang];
  } else {
    const citedFilePassages = citedIds
      .map((id) => passageById.get(id))
      .filter((p): p is InternalPassage => Boolean(p && p.kind === "file"));

    if (bestKbScore < SCORES.lowSupportScore && citedFilePassages.length === 0) {
      if (label === "green") label = "blue";
      notices.push("low_source_match");
    }

    if (hasUnsupportedNumber(answerText, allPassages)) {
      if (label === "green") label = "blue";
    }

    if (lane === "report" && citedFilePassages.length > 0) {
      const confs = citedFilePassages
        .map((p) => p.ocrConfidence)
        .filter((c): c is number => typeof c === "number");
      if (confs.length > 0) {
        const mean = confs.reduce((a, b) => a + b, 0) / confs.length;
        if (mean < MEAN_OCR_CONFIDENCE_MIN) {
          if (label === "green") label = "blue";
          notices.push("ocr_unclear");
        }
      }
    }
  }

  const sources: SourceRef[] =
    kind === "insufficient"
      ? []
      : citedIds
          .map((id) => passageById.get(id)!)
          .slice(0, 5)
          .map((p) => ({
            id: p.id,
            kind: p.kind,
            title: p.title,
            ...(p.fileLabel ? { fileLabel: p.fileLabel } : {}),
            ...(p.url ? { url: p.url } : {}),
            excerpt: p.text.slice(0, 240),
            support: passageSupportMap.get(p.id) ?? "partial",
            ...(p.page !== undefined ? { page: p.page } : {}),
          }));

  // 10. Save to cache if eligible
  let createdEntryId: string | undefined;
  const withinLimit =
    lane === "quick" && countUnits(answerText, langInfo.lengthMode) <= lengthLimit;

  if (
    opts.save !== false &&
    cacheable &&
    kind === "answer" &&
    label === "green" &&
    judgeStatus === "ok" &&
    canCacheQuestion(req.question, req.lang) &&
    !gen.usedUserKey &&
    withinLimit &&
    env.DB &&
    env.VECTORIZE_CACHE
  ) {
    createdEntryId = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + CACHE_TTL_DAYS * 86400;
    const sourcesToSave = sources.map((s) => ({
      id: s.id,
      title: s.title,
      url: s.url,
      excerpt: s.excerpt.slice(0, 240),
      kind: s.kind,
    }));

    await cacheUpsert(env, createdEntryId, questionVec, req.lang);
    await env.DB.prepare(
      `INSERT INTO cache_entries (
        id, lang, question, answer, sources_json, writer_model, judge_model,
        groundedness, created_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'full', ?, ?)`,
    )
      .bind(
        createdEntryId,
        req.lang,
        req.question,
        answerText,
        JSON.stringify(sourcesToSave),
        gen.model,
        env.GROQ_JUDGE_MODEL,
        now,
        expiresAt,
      )
      .run();

    await runHousekeeping(env);
  }

  const latencyMs = Date.now() - t0;
  await logRequest(env, {
    lane,
    lang: req.lang,
    outcome: "fresh",
    label,
    latencyMs,
    writerModel: gen.model,
    judgeModel: env.GROQ_JUDGE_MODEL,
    judgeStatus,
    usedUserKey: gen.usedUserKey,
    fallbackUsed: gen.usedBackup,
    runId: opts.runId,
  });

  return {
    createdEntryId,
    response: {
      ok: true,
      kind,
      lane,
      answer: answerText,
      doctorLine: kind === "answer" ? DOCTOR_LINE[req.lang] : "",
      ...(emergencyNote ? { emergencyNote } : {}),
      label,
      origin: "fresh",
      sources,
      notices,
      judge: judgeStatus,
      usedUserKey: gen.usedUserKey,
      usedBackupModel: gen.usedBackup,
      latencyMs,
    },
  };
}
