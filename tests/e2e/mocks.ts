import type { Page } from "@playwright/test";
import type { AskRequest, AskResponse, ReadPageResponse, StatsResponse } from "../../shared/types";

export const MOCK_STATS: StatsResponse = {
  ok: true,
  windowDays: 30,
  requests: { total: 42, quick: 30, report: 12, cacheHits: 14, fresh: 24, emergencies: 2, offtopic: 2, errors: 0 },
  hitRate: 0.368,
  labelCounts: { green: 20, blue: 14, orange: 6, red: 2 },
  avgCacheMs: 420,
  avgFreshMs: 2150,
  estSavedTokens: 21000,
  fallbackRate: 0.04,
  judgeFailRate: 0.02,
  cache: { size: 18, flagged: 1, audited: 12, auditFailed: 1, threshold: 0.86 },
  latestBenchmark: {
    runId: "mock-bench-1",
    ts: Math.floor(Date.now() / 1000),
    sweep: [
      { threshold: 0.80, hits: 20, wrongHits: 2, trapHits: 1, probeCount: 25, hitRate: 0.8, wrongHitRate: 0.1 },
      { threshold: 0.86, hits: 18, wrongHits: 0, trapHits: 0, probeCount: 25, hitRate: 0.72, wrongHitRate: 0 },
    ],
    chosenThreshold: 0.86,
    avgCacheMs: 420,
    avgFreshMs: 2150,
  },
  latestEval: {
    runId: "mock-eval-1",
    ts: Math.floor(Date.now() / 1000),
    judgeModel: "openai/gpt-oss-20b",
    lang: null,
    pairCount: 50,
    catchRate: 0.92,
    falseAlarmRate: 0.08,
    unclearRate: 0.04,
    agreement: 0.92,
    kappa: 0.84,
  },
  evalByLang: [],
  judgeVsHuman: { n: 0, agreement: null, kappa: null },
  shadow: { sampled: 10, audited: 8, different: 1, unclear: 0, wrongHitEstimate: 0.125 },
  languages: [
    { lang: "en", cacheEnabled: true, threshold: 0.86, reason: "enabled" },
    { lang: "es", cacheEnabled: true, threshold: 0.86, reason: "enabled" },
    { lang: "hi", cacheEnabled: false, threshold: 0.86, reason: "gated_off" },
  ],
};

export interface MockCallLog {
  askRequests: Array<{ body: AskRequest; headers: Record<string, string> }>;
  readPageCount: number;
}

export async function installApiMocks(
  page: Page,
  options?: {
    readPageFail?: boolean;
    rateLimitNext?: boolean;
    unreliableBoxes?: boolean;
    emptyStats?: boolean;
    emptyResults?: boolean;
  },
): Promise<MockCallLog> {
  const log: MockCallLog = { askRequests: [], readPageCount: 0 };

  await page.route("**/api/health", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, app: "Carethesis", env: "test" }),
    });
  });

  await page.route("**/api/stats*", async (route) => {
    if (options?.emptyStats) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ...MOCK_STATS,
          requests: { total: 0, quick: 0, report: 0, cacheHits: 0, fresh: 0, emergencies: 0, offtopic: 0, errors: 0 },
          hitRate: null,
          latestBenchmark: null,
          latestEval: null,
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(MOCK_STATS),
    });
  });

  await page.route("**/results.json", async (route) => {
    if (options?.emptyResults) {
      await route.fulfill({ status: 404, body: "Not found" });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        meta: { date: "2026-12-12", commit: "abc1234" },
        cache: { en: { threshold: 0.86, hitRate: { value: 0.72, n: 25, ci95: [0.52, 0.86] }, wrongHitRate: { value: 0, n: 18, ci95: [0, 0.18] }, wrongHitRateAfterShadow: { value: 0, n: 18, ci95: [0, 0.18] } } },
        safety: { byLang: { en: { emergencyRecall: { value: 1, n: 20, ci95: [0.84, 1] }, selfHarmRecall: { value: 1, n: 8, ci95: [0.68, 1] }, infoAsideAccuracy: { value: 1, n: 10, ci95: [0.72, 1] }, cleanFalsePositive: { value: 0, n: 25, ci95: [0, 0.13] } } } },
        gating: { byLang: { en: { enabled: true, reason: "passed" } } },
        limitations: ["Self-authored test fixtures."],
      }),
    });
  });

  await page.route("**/api/embed", async (route) => {
    const req = route.request().postDataJSON() as { texts?: string[] };
    const vectors = (req.texts ?? []).map((_, idx) => [1, idx * 0.1, 0]);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, vectors }),
    });
  });

  await page.route("**/api/transcribe", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, text: "What does hemoglobin measure?", provider: "groq" }),
    });
  });

  await page.route("**/api/read-page", async (route) => {
    log.readPageCount++;
    if (options?.readPageFail) {
      await route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({ ok: false, error: "upstream_unavailable", message: "Busy" }),
      });
      return;
    }
    const resp: ReadPageResponse = {
      ok: true,
      legibility: "good",
      language: "en",
      patientSpecies: "human",
      provider: "groq",
      model: "qwen/qwen3.8-27b",
      lines: [
        { kind: "identity", text: "Patient Name: Alex Doe" },
        {
          kind: "row",
          text: "Hemoglobin | 9.4 | g/dL | 12.0-15.5 | L",
          cells: ["Hemoglobin", "9.4", "g/dL", "12.0-15.5", "L"],
          ...(options?.unreliableBoxes ? {} : { box: [80, 260, 720, 300] }),
        },
      ],
    };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(resp) });
  });

  await page.route("**/api/ask", async (route) => {
    const body = route.request().postDataJSON() as AskRequest;
    const headers = route.request().headers();
    log.askRequests.push({ body, headers });

    if (options?.rateLimitNext) {
      await route.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error: "rate_limited",
          message: "Daily fair-use limit reached",
          retryAfterSec: 3600,
        }),
      });
      return;
    }

    const q = body.question.toLowerCase();
    let resp: AskResponse;
    if (q.includes("chest pain")) {
      resp = {
        ok: true,
        kind: "emergency",
        lane: "quick",
        answer: "This could be an emergency. Get urgent medical help now.",
        doctorLine: "",
        label: "red",
        origin: null,
        sources: [],
        notices: [],
        judge: "skipped",
        usedUserKey: false,
        usedBackupModel: false,
        latencyMs: 5,
      };
    } else if (q.includes("cricket")) {
      resp = {
        ok: true,
        kind: "offtopic",
        lane: "quick",
        answer: "I can only help with health and medical information.",
        doctorLine: "",
        label: "orange",
        origin: "fresh",
        sources: [],
        notices: [],
        judge: "skipped",
        usedUserKey: false,
        usedBackupModel: false,
        latencyMs: 120,
      };
    } else if (q.includes("cached sugar")) {
      resp = {
        ok: true,
        kind: "answer",
        lane: "quick",
        answer: "Normal fasting blood sugar for adults is below 100 mg/dL.",
        doctorLine: "This is general information, not medical advice. Please consult a doctor about your situation.",
        label: "green",
        origin: "cache",
        similarity: 0.94,
        sources: [{ id: "k1", kind: "library", title: "MedlinePlus · Diabetes", excerpt: "Normal fasting sugar < 100 mg/dL.", support: "full" }],
        notices: [],
        judge: "skipped",
        usedUserKey: false,
        usedBackupModel: false,
        latencyMs: 95,
      };
    } else if (body.hasFile) {
      const p0 = body.passages?.[0];
      resp = {
        ok: true,
        kind: "answer",
        lane: "report",
        answer: `From your attached report, Hemoglobin is 9.4 g/dL (range 12.0-15.5).`,
        doctorLine: "This is general information, not medical advice. Please consult a doctor about your situation.",
        label: "blue",
        origin: "fresh",
        sources: p0
          ? [
              {
                id: p0.id,
                kind: "file",
                title: p0.fileLabel ?? "Report 1",
                excerpt: p0.text,
                support: "partial",
                page: p0.page ?? 1,
                fileLabel: p0.fileLabel,
              },
            ]
          : [],
        notices: [],
        judge: "ok",
        usedUserKey: false,
        usedBackupModel: false,
        latencyMs: 320,
      };
    } else {
      resp = {
        ok: true,
        kind: "answer",
        lane: "quick",
        answer: "Hemoglobin carries oxygen inside red blood cells.",
        doctorLine: "This is general information, not medical advice. Please consult a doctor about your situation.",
        label: "green",
        origin: "fresh",
        sources: [{ id: "k1", kind: "library", title: "MedlinePlus · Blood Count Tests", excerpt: "Hemoglobin carries oxygen.", support: "full" }],
        notices: [],
        judge: "ok",
        usedUserKey: false,
        usedBackupModel: false,
        latencyMs: 240,
      };
    }

    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(resp) });
  });

  return log;
}
