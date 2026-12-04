import { Hono } from "hono";
import { CACHE_THRESHOLD_DEFAULT, LANGUAGES, type LabelId } from "../../shared/constants";
import type { EvalSummary, StatsResponse, SweepPoint } from "../../shared/types";
import { cohenKappa, rate } from "../lib/stats";
import { getRuntimeSettings, getThresholdForLang } from "../services/settings";

export const statsRoutes = new Hono<{ Bindings: Env }>();

let cachedStats: { key: string; expiresAt: number; data: StatsResponse } | null = null;

statsRoutes.get("/stats", async (c) => {
  const daysRaw = Number(c.req.query("days") ?? 30);
  const windowDays = Number.isFinite(daysRaw)
    ? Math.max(1, Math.min(365, Math.floor(daysRaw)))
    : 30;
  const cacheKey = String(windowDays);

  if (cachedStats && cachedStats.key === cacheKey && Date.now() < cachedStats.expiresAt) {
    return c.json(cachedStats.data);
  }

  const db = c.env.DB;
  if (!db) {
    return c.json({ ok: false, error: "internal_error", message: "DB unavailable" }, 500);
  }

  const sinceTs = Math.floor(Date.now() / 1000) - windowDays * 86400;

  const agg = await db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN lane = 'quick' THEN 1 ELSE 0 END) AS quick,
        SUM(CASE WHEN lane = 'report' THEN 1 ELSE 0 END) AS report,
        SUM(CASE WHEN outcome = 'cache_hit' THEN 1 ELSE 0 END) AS cacheHits,
        SUM(CASE WHEN outcome = 'fresh' THEN 1 ELSE 0 END) AS fresh,
        SUM(CASE WHEN outcome = 'emergency' THEN 1 ELSE 0 END) AS emergencies,
        SUM(CASE WHEN outcome = 'offtopic' THEN 1 ELSE 0 END) AS offtopic,
        SUM(CASE WHEN outcome = 'error' THEN 1 ELSE 0 END) AS errors,
        SUM(CASE WHEN lane = 'quick' AND outcome IN ('cache_hit', 'fresh') THEN 1 ELSE 0 END) AS cacheableQuick,
        SUM(CASE WHEN label = 'green' THEN 1 ELSE 0 END) AS green,
        SUM(CASE WHEN label = 'blue' THEN 1 ELSE 0 END) AS blue,
        SUM(CASE WHEN label = 'orange' THEN 1 ELSE 0 END) AS orange,
        SUM(CASE WHEN label = 'red' THEN 1 ELSE 0 END) AS red,
        AVG(CASE WHEN outcome = 'cache_hit' THEN latency_ms END) AS avgCacheMs,
        AVG(CASE WHEN outcome = 'fresh' THEN latency_ms END) AS avgFreshMs,
        COALESCE(SUM(est_saved_tokens), 0) AS estSavedTokens,
        SUM(CASE WHEN fallback_used = 1 THEN 1 ELSE 0 END) AS fallbackUsed,
        SUM(CASE WHEN judge_status = 'failed' THEN 1 ELSE 0 END) AS judgeFailed,
        SUM(CASE WHEN judge_status IN ('ok', 'failed') THEN 1 ELSE 0 END) AS judgeAttempted
      FROM request_log
      WHERE ts >= ? AND run_id IS NULL`,
    )
    .bind(sinceTs)
    .first<Record<string, number | null>>();

  const cacheAgg = await db
    .prepare(
      `SELECT
        COUNT(*) AS size,
        SUM(CASE WHEN flagged = 1 THEN 1 ELSE 0 END) AS flagged,
        SUM(CASE WHEN audit_status != 'unaudited' THEN 1 ELSE 0 END) AS audited,
        SUM(CASE WHEN audit_status = 'fail' THEN 1 ELSE 0 END) AS auditFailed
      FROM cache_entries`,
    )
    .first<Record<string, number | null>>();

  const threshRow = await db
    .prepare("SELECT value FROM app_settings WHERE key = 'cache_threshold'")
    .first<{ value: string }>();
  const threshold = threshRow && Number.isFinite(Number(threshRow.value))
    ? Number(threshRow.value)
    : CACHE_THRESHOLD_DEFAULT;

  const benchRow = await db
    .prepare(
      `SELECT id, ts, threshold, avg_cache_ms, avg_fresh_ms, details_json
       FROM benchmark_runs
       ORDER BY ts DESC LIMIT 1`,
    )
    .first<{
      id: string;
      ts: number;
      threshold: number | null;
      avg_cache_ms: number | null;
      avg_fresh_ms: number | null;
      details_json: string | null;
    }>();

  const evalRows = await db
    .prepare(
      `SELECT id, ts, judge_model, lang, pair_count, catch_rate, false_alarm_rate, agreement, kappa, notes
       FROM eval_runs
       ORDER BY ts DESC LIMIT 20`,
    )
    .all<{
      id: string;
      ts: number;
      judge_model: string;
      lang: string | null;
      pair_count: number;
      catch_rate: number | null;
      false_alarm_rate: number | null;
      agreement: number | null;
      kappa: number | null;
      notes: string | null;
    }>();

  let latestEval: EvalSummary | null = null;
  const evalByLang: EvalSummary[] = [];
  const seenLangs = new Set<string>();

  for (const r of evalRows.results) {
    let unclearRate: number | null = null;
    if (r.notes) {
      try {
        const parsed = JSON.parse(r.notes) as { unclearRate?: number | null };
        if (typeof parsed.unclearRate === "number") unclearRate = parsed.unclearRate;
      } catch {
        // ignore non-JSON notes
      }
    }
    const item: EvalSummary = {
      runId: r.id,
      ts: r.ts,
      judgeModel: r.judge_model,
      lang: r.lang,
      pairCount: r.pair_count,
      catchRate: r.catch_rate,
      falseAlarmRate: r.false_alarm_rate,
      unclearRate,
      agreement: r.agreement,
      kappa: r.kappa,
    };
    if (!r.lang && !latestEval) {
      latestEval = item;
    } else if (r.lang && !seenLangs.has(r.lang)) {
      seenLangs.add(r.lang);
      evalByLang.push(item);
    }
  }

  // Judge vs human agreement over entries having both human_labels and audit_status != 'unaudited'
  const jvhRows = await db
    .prepare(
      `SELECT h.label AS human_label, c.audit_status AS audit_status
       FROM human_labels h
       JOIN cache_entries c ON c.id = h.cache_entry_id
       WHERE c.audit_status IN ('pass', 'fail')`,
    )
    .all<{ human_label: string; audit_status: string }>();

  const humanArr: boolean[] = [];
  const auditArr: boolean[] = [];
  let jvhAgree = 0;
  for (const row of jvhRows.results) {
    const hOk = row.human_label === "ok";
    const aOk = row.audit_status === "pass";
    humanArr.push(hOk);
    auditArr.push(aOk);
    if (hOk === aOk) jvhAgree++;
  }

  const total = agg?.total ?? 0;
  const cacheHits = agg?.cacheHits ?? 0;
  const cacheableQuick = agg?.cacheableQuick ?? 0;
  const fresh = agg?.fresh ?? 0;
  const fallbackUsed = agg?.fallbackUsed ?? 0;
  const judgeFailed = agg?.judgeFailed ?? 0;
  const judgeAttempted = agg?.judgeAttempted ?? 0;

  const labelCounts: Record<LabelId, number> = {
    green: agg?.green ?? 0,
    blue: agg?.blue ?? 0,
    orange: agg?.orange ?? 0,
    red: agg?.red ?? 0,
  };

  let latestBenchmark: StatsResponse["latestBenchmark"] = null;
  if (benchRow) {
    let sweep: SweepPoint[] = [];
    if (benchRow.details_json) {
      try {
        sweep = JSON.parse(benchRow.details_json) as SweepPoint[];
      } catch {
        sweep = [];
      }
    }
    latestBenchmark = {
      runId: benchRow.id,
      ts: benchRow.ts,
      sweep,
      chosenThreshold: benchRow.threshold ?? threshold,
      avgCacheMs: benchRow.avg_cache_ms,
      avgFreshMs: benchRow.avg_fresh_ms,
    };
  }

  const shadowAgg = await db
    .prepare(
      `SELECT
        COUNT(*) AS sampled,
        SUM(CASE WHEN status != 'pending' THEN 1 ELSE 0 END) AS audited,
        SUM(CASE WHEN status = 'different' THEN 1 ELSE 0 END) AS different,
        SUM(CASE WHEN status = 'unclear' THEN 1 ELSE 0 END) AS unclear
       FROM hit_samples`,
    )
    .first<{
      sampled: number | null;
      audited: number | null;
      different: number | null;
      unclear: number | null;
    }>()
    .catch(() => null);

  const runtimeSettings = await getRuntimeSettings(c.env);
  const shadowAudited = shadowAgg?.audited ?? 0;
  const shadowDiff = shadowAgg?.different ?? 0;
  const languages = LANGUAGES.map((l) => {
    const enabled = runtimeSettings.cacheLangs.has(l.code);
    return {
      lang: l.code,
      cacheEnabled: enabled,
      threshold: getThresholdForLang(runtimeSettings, l.code),
      reason: enabled ? "enabled" : "gated_off",
    };
  });

  const response: StatsResponse = {
    ok: true,
    windowDays,
    requests: {
      total,
      quick: agg?.quick ?? 0,
      report: agg?.report ?? 0,
      cacheHits,
      fresh,
      emergencies: agg?.emergencies ?? 0,
      offtopic: agg?.offtopic ?? 0,
      errors: agg?.errors ?? 0,
    },
    hitRate: rate(cacheHits, cacheableQuick),
    labelCounts,
    avgCacheMs: agg?.avgCacheMs ?? null,
    avgFreshMs: agg?.avgFreshMs ?? null,
    estSavedTokens: agg?.estSavedTokens ?? 0,
    fallbackRate: rate(fallbackUsed, fresh),
    judgeFailRate: rate(judgeFailed, judgeAttempted),
    cache: {
      size: cacheAgg?.size ?? 0,
      flagged: cacheAgg?.flagged ?? 0,
      audited: cacheAgg?.audited ?? 0,
      auditFailed: cacheAgg?.auditFailed ?? 0,
      threshold,
    },
    latestBenchmark,
    latestEval,
    evalByLang,
    judgeVsHuman: {
      n: humanArr.length,
      agreement: rate(jvhAgree, humanArr.length),
      kappa: cohenKappa(humanArr, auditArr),
    },
    shadow: {
      sampled: shadowAgg?.sampled ?? 0,
      audited: shadowAudited,
      different: shadowDiff,
      unclear: shadowAgg?.unclear ?? 0,
      wrongHitEstimate: rate(shadowDiff, shadowAudited),
    },
    languages,
  };

  cachedStats = { key: cacheKey, expiresAt: Date.now() + 30_000, data: response };
  return c.json(response);
});
