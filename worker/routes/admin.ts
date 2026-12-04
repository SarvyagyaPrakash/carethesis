import { Hono } from "hono";
import {
  CACHE_THRESHOLD_DEFAULT,
  CACHE_THRESHOLD_SWEEP,
  type LangCode,
} from "../../shared/constants";
import type { ApiError } from "../../shared/types";
import { computeBenchmarkShadowMetrics } from "../lib/shadow";
import { cohenKappa, rate, sweepFromProbes } from "../lib/stats";
import { sha256Hex } from "../lib/text";
import { runAskPipeline } from "../pipeline/ask";
import { requireAdmin } from "../services/adminAuth";
import { compareAnswers } from "../services/judge";
import {
  getRuntimeSettings,
  invalidateRuntimeSettingsCache,
  validateSettingValue,
} from "../services/settings";
import {
  cacheDelete,
  cacheQuery,
  embedMany,
  embedOne,
  kbQuery,
  kbUpsert,
  type KbMetadata,
} from "../services/vectors";

export const adminRoutes = new Hono<{ Bindings: Env }>();

adminRoutes.use("*", requireAdmin);

function badReq(message: string): ApiError {
  return { ok: false, error: "bad_request", message };
}

interface IngestChunkInput {
  id: string;
  title: string;
  url: string;
  doc: string;
  chunk: number;
  text: string;
}

adminRoutes.post("/kb/ingest", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { chunks?: IngestChunkInput[] } | null;
  if (!body || !Array.isArray(body.chunks) || body.chunks.length === 0 || body.chunks.length > 8) {
    return c.json(badReq("chunks must be a non-empty array of at most 8 items"), 400);
  }

  const texts = body.chunks.map((ch) => `${ch.title}. ${ch.text}`);
  const vectors = await embedMany(c.env, texts);

  const mutation = await kbUpsert(
    c.env,
    body.chunks.map((ch, idx) => {
      const metadata: KbMetadata = {
        doc: ch.doc,
        title: ch.title,
        url: ch.url,
        source: "MedlinePlus",
        text: ch.text,
        chunk: ch.chunk,
      };
      return { id: ch.id, values: vectors[idx], metadata };
    }),
  );

  return c.json({ ok: true, count: body.chunks.length, mutation });
});

adminRoutes.post("/kb/probe", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { query?: string; lang?: string } | null;
  if (!body || typeof body.query !== "string" || !body.query.trim()) {
    return c.json(badReq("query is required"), 400);
  }

  const vec = await embedOne(c.env, body.query.trim());
  const matches = await kbQuery(c.env, vec, 5);
  return c.json({
    ok: true,
    results: matches.matches.map((m) => ({
      title: String((m.metadata as Record<string, unknown> | undefined)?.title ?? ""),
      score: Number(m.score.toFixed(4)),
    })),
  });
});

adminRoutes.post("/threshold", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { value?: number } | null;
  const val = body?.value;
  if (typeof val !== "number" || !Number.isFinite(val) || val < 0.5 || val > 0.99) {
    return c.json(badReq("value must be between 0.5 and 0.99"), 400);
  }
  const now = Math.floor(Date.now() / 1000);
  await c.env.DB!.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('cache_threshold', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?`,
  )
    .bind(String(val), now, String(val), now)
    .run();
  invalidateRuntimeSettingsCache();
  return c.json({ ok: true, threshold: val });
});

adminRoutes.get("/settings", async (c) => {
  const settings = await getRuntimeSettings(c.env);
  return c.json({
    ok: true,
    settings: {
      hit_sample_rate: settings.hitSampleRate,
      cache_threshold: settings.globalThreshold,
      cache_langs: Array.from(settings.cacheLangs),
      ...settings.raw,
    },
  });
});

adminRoutes.post("/settings", async (c) => {
  const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return c.json(badReq("JSON object required"), 400);
  }
  const db = c.env.DB!;
  const now = Math.floor(Date.now() / 1000);
  const updated: Record<string, string> = {};

  for (const [key, rawVal] of Object.entries(body)) {
    const strVal = Array.isArray(rawVal) ? rawVal.join(",") : String(rawVal ?? "");
    const check = validateSettingValue(key, strVal);
    if (!check.ok) {
      return c.json(badReq(check.message), 400);
    }
    await db
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?`,
      )
      .bind(key, check.value, now, check.value, now)
      .run();
    updated[key] = check.value;
  }

  invalidateRuntimeSettingsCache();
  return c.json({ ok: true, updated });
});

adminRoutes.post("/audit/hits", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { limit?: number };
  const limit = Math.max(1, Math.min(4, Math.floor(body.limit ?? 4)));
  const db = c.env.DB!;

  const samples = await db
    .prepare(
      `SELECT h.id, h.entry_id, h.asked_question, h.lang, e.answer AS entry_answer
       FROM hit_samples h
       JOIN cache_entries e ON e.id = h.entry_id
       WHERE h.status = 'pending'
       ORDER BY h.ts ASC LIMIT ?`,
    )
    .bind(limit)
    .all<{
      id: number;
      entry_id: string;
      asked_question: string;
      lang: LangCode;
      entry_answer: string;
    }>();

  let same = 0;
  let different = 0;
  let unclear = 0;

  for (const s of samples.results) {
    const freshOut = await runAskPipeline(
      c.env,
      "shadow-audit",
      { question: s.asked_question, lang: s.lang, hasFile: false },
      { skipCache: true, save: false, skipRateLimit: true },
    );
    const now = Math.floor(Date.now() / 1000);

    if (freshOut.response.label !== "green" || freshOut.response.kind !== "answer") {
      await db
        .prepare("UPDATE hit_samples SET status = 'unclear', audited_at = ? WHERE id = ?")
        .bind(now, s.id)
        .run();
      unclear++;
      continue;
    }

    const swapped = Math.random() < 0.5;
    const ansA = swapped ? freshOut.response.answer : s.entry_answer;
    const ansB = swapped ? s.entry_answer : freshOut.response.answer;
    const cmp = await compareAnswers(c.env, s.asked_question, ansA, ansB);
    const verdict = cmp.status === "ok" && cmp.verdict ? cmp.verdict : "unclear";

    await db
      .prepare("UPDATE hit_samples SET status = ?, audited_at = ? WHERE id = ?")
      .bind(verdict, now, s.id)
      .run();

    if (verdict === "different") {
      await db
        .prepare(
          "UPDATE cache_entries SET wrong_hit_count = wrong_hit_count + 1, flagged = 1 WHERE id = ?",
        )
        .bind(s.entry_id)
        .run();
      await cacheDelete(c.env, [s.entry_id]);
      different++;
    } else if (verdict === "same") {
      same++;
    } else {
      unclear++;
    }
  }

  return c.json({ ok: true, audited: samples.results.length, same, different, unclear });
});

adminRoutes.post("/benchmark/audit", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    runId?: string;
    limit?: number;
    texts?: Record<string, string>;
  } | null;
  if (!body?.runId) return c.json(badReq("runId is required"), 400);
  const limit = Math.max(1, Math.min(4, Math.floor(body.limit ?? 4)));
  const db = c.env.DB!;

  const rows = await db
    .prepare(
      `SELECT b.item_id, b.lang, b.matched_entry_id, e.answer AS entry_answer, e.question AS entry_question
       FROM benchmark_items b
       JOIN cache_entries e ON e.id = b.matched_entry_id
       WHERE b.run_id = ? AND b.role = 'probe' AND b.matched_entry_id IS NOT NULL AND b.judge_verdict IS NULL
       ORDER BY b.ts ASC LIMIT ?`,
    )
    .bind(body.runId, limit)
    .all<{
      item_id: string;
      lang: LangCode;
      matched_entry_id: string;
      entry_answer: string;
      entry_question: string;
    }>();

  let audited = 0;
  for (const r of rows.results) {
    const probeText = body.texts?.[r.item_id] ?? r.entry_question;
    const freshOut = await runAskPipeline(
      c.env,
      body.runId,
      { question: probeText, lang: r.lang, hasFile: false },
      { skipCache: true, save: false, skipRateLimit: true, runId: body.runId },
    );

    let verdict: "same" | "different" | "unclear" = "unclear";
    if (freshOut.response.label === "green" && freshOut.response.kind === "answer") {
      const swapped = Math.random() < 0.5;
      const ansA = swapped ? freshOut.response.answer : r.entry_answer;
      const ansB = swapped ? r.entry_answer : freshOut.response.answer;
      const cmp = await compareAnswers(c.env, probeText, ansA, ansB);
      verdict = cmp.status === "ok" && cmp.verdict ? cmp.verdict : "unclear";
    }

    await db
      .prepare("UPDATE benchmark_items SET judge_verdict = ? WHERE run_id = ? AND item_id = ?")
      .bind(verdict, body.runId, r.item_id)
      .run();
    audited++;
  }

  return c.json({ ok: true, runId: body.runId, audited });
});

adminRoutes.post("/cache/reset", async (c) => {
  const db = c.env.DB!;
  const rows = await db.prepare("SELECT id FROM cache_entries").all<{ id: string }>();
  const ids = rows.results.map((r) => r.id);

  for (let i = 0; i < ids.length; i += 100) {
    await cacheDelete(c.env, ids.slice(i, i + 100));
  }
  await db.prepare("DELETE FROM cache_entries").run();
  await db.prepare("DELETE FROM entry_groups").run();

  return c.json({ ok: true, deleted: ids.length });
});

adminRoutes.post("/audit/run", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { limit?: number };
  const limit = Math.max(1, Math.min(5, Math.floor(body.limit ?? 5)));
  const db = c.env.DB!;

  const entries = await db
    .prepare(
      `SELECT id, lang, question, answer
       FROM cache_entries
       WHERE audit_status = 'unaudited' AND flagged = 0
       ORDER BY created_at ASC LIMIT ?`,
    )
    .bind(limit)
    .all<{ id: string; lang: LangCode; question: string; answer: string }>();

  let passed = 0;
  let failed = 0;
  let unclear = 0;
  const details: Array<{ id: string; verdict: string }> = [];

  for (const entry of entries.results) {
    const freshOut = await runAskPipeline(
      c.env,
      "audit",
      { question: entry.question, lang: entry.lang, hasFile: false },
      { skipCache: true, save: false, skipRateLimit: true },
    );

    const now = Math.floor(Date.now() / 1000);
    const freshHash = await sha256Hex(freshOut.response.answer);

    if (freshOut.response.label !== "green" || freshOut.response.kind !== "answer") {
      await db
        .prepare(
          `INSERT INTO audit_results (cache_entry_id, ts, verdict, order_swapped, judge_model, fresh_answer_hash)
           VALUES (?, ?, 'unclear', 0, ?, ?)`,
        )
        .bind(entry.id, now, c.env.GROQ_JUDGE_MODEL, freshHash)
        .run();
      unclear++;
      details.push({ id: entry.id, verdict: "unclear" });
      continue;
    }

    const swapped = Math.random() < 0.5;
    const ansA = swapped ? freshOut.response.answer : entry.answer;
    const ansB = swapped ? entry.answer : freshOut.response.answer;
    const cmp = await compareAnswers(c.env, entry.question, ansA, ansB);
    const verdict = cmp.status === "ok" && cmp.verdict ? cmp.verdict : "unclear";

    await db
      .prepare(
        `INSERT INTO audit_results (cache_entry_id, ts, verdict, order_swapped, judge_model, fresh_answer_hash)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(entry.id, now, verdict, swapped ? 1 : 0, c.env.GROQ_JUDGE_MODEL, freshHash)
      .run();

    if (verdict === "same") {
      await db
        .prepare("UPDATE cache_entries SET audit_status = 'pass', audit_at = ? WHERE id = ?")
        .bind(now, entry.id)
        .run();
      passed++;
    } else if (verdict === "different") {
      await db
        .prepare(
          "UPDATE cache_entries SET audit_status = 'fail', audit_at = ?, flagged = 1 WHERE id = ?",
        )
        .bind(now, entry.id)
        .run();
      await cacheDelete(c.env, [entry.id]);
      failed++;
    } else {
      unclear++;
    }
    details.push({ id: entry.id, verdict });
  }

  return c.json({
    ok: true,
    audited: entries.results.length,
    passed,
    failed,
    unclear,
    details,
  });
});

interface EvalPairInput {
  lang: string;
  question?: string;
  text_a: string;
  text_b: string;
  expected: "same" | "different";
  kind: "paraphrase" | "trap";
  notes?: string;
}

adminRoutes.post("/eval/seed", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { pairs?: EvalPairInput[] } | null;
  if (!body || !Array.isArray(body.pairs) || body.pairs.length === 0) {
    return c.json(badReq("pairs array is required"), 400);
  }
  const db = c.env.DB!;
  for (const p of body.pairs) {
    await db
      .prepare(
        `INSERT INTO eval_pairs (lang, question, text_a, text_b, expected, kind, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(p.lang, p.question ?? null, p.text_a, p.text_b, p.expected, p.kind, p.notes ?? null)
      .run();
  }
  return c.json({ ok: true, inserted: body.pairs.length });
});

adminRoutes.post("/eval/run", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    runId?: string;
    after?: number;
    limit?: number;
  } | null;
  if (!body?.runId) return c.json(badReq("runId is required"), 400);
  const after = body.after ?? 0;
  const limit = Math.max(1, Math.min(8, Math.floor(body.limit ?? 8)));
  const db = c.env.DB!;

  const pairs = await db
    .prepare(
      `SELECT id, lang, question, text_a, text_b, expected, kind
       FROM eval_pairs WHERE id > ? ORDER BY id ASC LIMIT ?`,
    )
    .bind(after, limit)
    .all<{
      id: number;
      lang: string;
      question: string | null;
      text_a: string;
      text_b: string;
      expected: "same" | "different";
      kind: "paraphrase" | "trap";
    }>();

  let lastId: number | null = null;
  const now = Math.floor(Date.now() / 1000);

  for (const p of pairs.results) {
    const swapped = Math.random() < 0.5;
    const ansA = swapped ? p.text_b : p.text_a;
    const ansB = swapped ? p.text_a : p.text_b;
    const cmp = await compareAnswers(c.env, p.question ?? "", ansA, ansB);
    const verdict = cmp.status === "ok" && cmp.verdict ? cmp.verdict : "failed";

    await db
      .prepare(
        `INSERT OR REPLACE INTO eval_results (run_id, pair_id, lang, kind, expected, verdict, order_swapped, ts)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(body.runId, p.id, p.lang, p.kind, p.expected, verdict, swapped ? 1 : 0, now)
      .run();

    lastId = p.id;
  }

  return c.json({
    ok: true,
    runId: body.runId,
    processed: pairs.results.length,
    nextAfter: pairs.results.length === limit ? lastId : null,
  });
});

function summarizeEval(
  rows: Array<{ kind: string; expected: string; verdict: string }>,
) {
  const traps = rows.filter((r) => r.kind === "trap");
  const paras = rows.filter((r) => r.kind === "paraphrase");
  const caught = traps.filter((r) => r.verdict === "different" || r.verdict === "unclear").length;
  const falseAlarms = paras.filter((r) => r.verdict === "different").length;
  const unclears = rows.filter((r) => r.verdict === "unclear").length;
  const correct = rows.filter((r) =>
    r.kind === "paraphrase"
      ? r.verdict === "same"
      : r.verdict === "different" || r.verdict === "unclear",
  ).length;

  const expectedSame = rows.map((r) => r.expected === "same");
  const judgedSame = rows.map((r) => r.verdict === "same");

  return {
    pairCount: rows.length,
    catchRate: rate(caught, traps.length),
    falseAlarmRate: rate(falseAlarms, paras.length),
    unclearRate: rate(unclears, rows.length),
    agreement: rate(correct, rows.length),
    kappa: cohenKappa(expectedSame, judgedSame),
  };
}

adminRoutes.post("/eval/finish", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { runId?: string } | null;
  if (!body?.runId) return c.json(badReq("runId is required"), 400);
  const db = c.env.DB!;

  const res = await db
    .prepare("SELECT lang, kind, expected, verdict FROM eval_results WHERE run_id = ?")
    .bind(body.runId)
    .all<{ lang: string; kind: string; expected: string; verdict: string }>();

  const now = Math.floor(Date.now() / 1000);
  const overall = summarizeEval(res.results);

  await db
    .prepare(
      `INSERT OR REPLACE INTO eval_runs
       (id, ts, judge_model, lang, pair_count, catch_rate, false_alarm_rate, agreement, kappa, notes)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      body.runId,
      now,
      c.env.GROQ_JUDGE_MODEL,
      overall.pairCount,
      overall.catchRate,
      overall.falseAlarmRate,
      overall.agreement,
      overall.kappa,
      JSON.stringify({ unclearRate: overall.unclearRate }),
    )
    .run();

  const langs = Array.from(new Set(res.results.map((r) => r.lang)));
  const byLang = [];
  for (const lang of langs) {
    const sub = summarizeEval(res.results.filter((r) => r.lang === lang));
    await db
      .prepare(
        `INSERT OR REPLACE INTO eval_runs
         (id, ts, judge_model, lang, pair_count, catch_rate, false_alarm_rate, agreement, kappa, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        `${body.runId}:${lang}`,
        now,
        c.env.GROQ_JUDGE_MODEL,
        lang,
        sub.pairCount,
        sub.catchRate,
        sub.falseAlarmRate,
        sub.agreement,
        sub.kappa,
        JSON.stringify({ unclearRate: sub.unclearRate }),
      )
      .run();
    byLang.push({ lang, ...sub });
  }

  return c.json({ ok: true, runId: body.runId, overall, byLang });
});

adminRoutes.get("/labels/next", async (c) => {
  const n = Math.max(1, Math.min(20, Number(c.req.query("n") ?? 10) || 10));
  const rows = await c.env.DB!.prepare(
    `SELECT c.id, c.lang, c.question, c.answer
     FROM cache_entries c
     LEFT JOIN human_labels h ON h.cache_entry_id = c.id
     WHERE h.cache_entry_id IS NULL
     ORDER BY RANDOM() LIMIT ?`,
  )
    .bind(n)
    .all<{ id: string; lang: string; question: string; answer: string }>();

  return c.json({ ok: true, items: rows.results });
});

adminRoutes.post("/labels", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    entryId?: string;
    label?: "ok" | "bad";
  } | null;
  if (!body?.entryId || (body.label !== "ok" && body.label !== "bad")) {
    return c.json(badReq("entryId and label ('ok'|'bad') are required"), 400);
  }
  const now = Math.floor(Date.now() / 1000);
  await c.env.DB!.prepare(
    `INSERT OR REPLACE INTO human_labels (cache_entry_id, label, ts) VALUES (?, ?, ?)`,
  )
    .bind(body.entryId, body.label, now)
    .run();
  return c.json({ ok: true });
});

interface BenchItemInput {
  id: string;
  group: string;
  role: "seed" | "probe";
  trap?: boolean;
  lang: LangCode;
  text: string;
}

adminRoutes.post("/benchmark/run", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    runId?: string;
    items?: BenchItemInput[];
  } | null;
  if (!body?.runId || !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 4) {
    return c.json(badReq("runId and items (1..4) are required"), 400);
  }
  const db = c.env.DB!;
  const now = Math.floor(Date.now() / 1000);
  const results = [];

  for (const item of body.items) {
    if (item.role === "seed") {
      const out = await runAskPipeline(
        c.env,
        "benchmark",
        { question: item.text, lang: item.lang, hasFile: false },
        { skipCache: true, save: true, skipRateLimit: true, runId: body.runId },
      );

      const outcome = out.createdEntryId ? "seeded" : "seed_not_cached";
      if (out.createdEntryId) {
        await db
          .prepare("INSERT OR REPLACE INTO entry_groups (entry_id, run_id, grp) VALUES (?, ?, ?)")
          .bind(out.createdEntryId, body.runId, item.group)
          .run();
      }
      await db
        .prepare(
          `INSERT OR REPLACE INTO benchmark_items
           (run_id, item_id, role, grp, lang, is_trap, outcome, created_entry_id, latency_ms, ts)
           VALUES (?, ?, 'seed', ?, ?, 0, ?, ?, ?, ?)`,
        )
        .bind(
          body.runId,
          item.id,
          item.group,
          item.lang,
          outcome,
          out.createdEntryId ?? null,
          out.response.latencyMs,
          now,
        )
        .run();
      results.push({ id: item.id, role: "seed", outcome, label: out.response.label });
    } else {
      const t0 = Date.now();
      const vec = await embedOne(c.env, item.text);
      const qRes = await cacheQuery(c.env, vec, item.lang, 1);
      const top = qRes.matches[0];
      const latencyMs = Date.now() - t0;

      let matchedGrp: string | null = null;
      let estSavedTokens = 0;
      if (top) {
        const grpRow = await db
          .prepare("SELECT grp FROM entry_groups WHERE entry_id = ?")
          .bind(top.id)
          .first<{ grp: string }>();
        matchedGrp = grpRow?.grp ?? null;
        const entryRow = await db
          .prepare("SELECT answer FROM cache_entries WHERE id = ?")
          .bind(top.id)
          .first<{ answer: string }>();
        if (entryRow) {
          estSavedTokens = Math.ceil((entryRow.answer.length + 1200) / 4);
        }
      }

      await db
        .prepare(
          `INSERT OR REPLACE INTO benchmark_items
           (run_id, item_id, role, grp, lang, is_trap, outcome, score, matched_entry_id, matched_grp, latency_ms, est_saved_tokens, ts)
           VALUES (?, ?, 'probe', ?, ?, ?, 'probed', ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          body.runId,
          item.id,
          item.group,
          item.lang,
          item.trap ? 1 : 0,
          top ? Number(top.score.toFixed(4)) : null,
          top?.id ?? null,
          matchedGrp,
          latencyMs,
          estSavedTokens,
          now,
        )
        .run();
      results.push({
        id: item.id,
        role: "probe",
        score: top ? Number(top.score.toFixed(4)) : null,
        matchedGrp,
      });
    }
  }

  return c.json({ ok: true, runId: body.runId, results });
});

adminRoutes.post("/benchmark/finish", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    runId?: string;
    threshold?: number;
  } | null;
  if (!body?.runId) return c.json(badReq("runId is required"), 400);
  const db = c.env.DB!;

  const items = await db
    .prepare(
      `SELECT role, grp, is_trap, score, matched_grp, judge_verdict, latency_ms, est_saved_tokens
       FROM benchmark_items WHERE run_id = ?`,
    )
    .bind(body.runId)
    .all<{
      role: string;
      grp: string;
      is_trap: number;
      score: number | null;
      matched_grp: string | null;
      judge_verdict: string | null;
      latency_ms: number | null;
      est_saved_tokens: number | null;
    }>();

  const seeds = items.results.filter((i) => i.role === "seed");
  const probes = items.results.filter((i) => i.role === "probe");

  const thresholds: number[] = [];
  for (
    let t = CACHE_THRESHOLD_SWEEP.min;
    t <= CACHE_THRESHOLD_SWEEP.max + 1e-6;
    t += CACHE_THRESHOLD_SWEEP.step
  ) {
    thresholds.push(Number(t.toFixed(2)));
  }

  const sweep = sweepFromProbes(
    probes.map((p) => ({
      score: p.score,
      matchedGroup: p.matched_grp,
      group: p.grp,
      isTrap: p.is_trap === 1,
    })),
    thresholds,
  );

  const chosenThreshold = body.threshold ?? CACHE_THRESHOLD_DEFAULT;
  const atThreshold = sweepFromProbes(
    probes.map((p) => ({
      score: p.score,
      matchedGroup: p.matched_grp,
      group: p.grp,
      isTrap: p.is_trap === 1,
    })),
    [chosenThreshold],
  )[0];

  const avgCacheMs =
    probes.length > 0
      ? probes.reduce((a, b) => a + (b.latency_ms ?? 0), 0) / probes.length
      : null;
  const avgFreshMs =
    seeds.length > 0
      ? seeds.reduce((a, b) => a + (b.latency_ms ?? 0), 0) / seeds.length
      : null;

  const estSavedTokens = probes
    .filter((p) => p.score !== null && p.score >= chosenThreshold)
    .reduce((a, b) => a + (b.est_saved_tokens ?? 0), 0);

  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      `INSERT OR REPLACE INTO benchmark_runs
       (id, ts, kind, threshold, total, hits, wrong_hits, avg_cache_ms, avg_fresh_ms, est_saved_tokens, details_json)
       VALUES (?, ?, 'threshold_sweep', ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      body.runId,
      now,
      chosenThreshold,
      probes.length,
      atThreshold.hits,
      atThreshold.wrongHits,
      avgCacheMs,
      avgFreshMs,
      estSavedTokens,
      JSON.stringify(sweep),
    )
    .run();

  const shadowMetrics = computeBenchmarkShadowMetrics(
    probes.map((p) => ({
      score: p.score,
      matchedGroup: p.matched_grp,
      group: p.grp,
      isTrap: p.is_trap === 1,
      judgeVerdict: p.judge_verdict,
    })),
    chosenThreshold,
  );

  return c.json({
    ok: true,
    runId: body.runId,
    chosenThreshold,
    atThreshold,
    sweep,
    avgCacheMs,
    avgFreshMs,
    estSavedTokens,
    ...shadowMetrics,
  });
});
