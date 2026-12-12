import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import type { ReadLine, ReadPageResponse } from "../shared/types";
import { groupLinesIntoPassages } from "../src/features/report/reportUtils";
import { wilson } from "../worker/lib/stats";

interface SynthTestRow {
  name: string;
  value: string;
  unit: string;
  range: string;
  flag: string;
}

interface SynthReportMeta {
  id: string;
  file: string;
  level: "clean" | "mild" | "hard";
  identity: string[];
  tests: SynthTestRow[];
}

const PROG_PATH = path.resolve(".finish/progress/reading.json");

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function prop(k: number, n: number) {
  const value = n === 0 ? 0 : k / n;
  const ci = wilson(k, n);
  return {
    value: Number(value.toFixed(4)),
    k,
    n,
    ci95: [Number(ci.lo.toFixed(4)), Number(ci.hi.toFixed(4))] as [number, number],
  };
}

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, "");
}

function scoreReport(lines: ReadLine[], meta: SynthReportMeta) {
  const normLines = lines.map((l) => norm(l.text));
  let valHits = 0;
  let rangeHits = 0;
  let flagHits = 0;

  for (const t of meta.tests) {
    const tName = norm(t.name).replace(/\(.*\)/g, "");
    const tShort = tName.slice(0, Math.min(8, tName.length));
    const tVal = norm(t.value);
    const tRange = norm(t.range);
    const tFlag = norm(t.flag);

    const matchingLines = normLines.filter((l) => l.includes(tShort) || l.includes(tName));
    if (matchingLines.some((l) => l.includes(tVal))) valHits++;
    if (matchingLines.some((l) => l.includes(tRange))) rangeHits++;
    if (matchingLines.some((l) => l.includes(tFlag))) flagHits++;
  }

  const passages = groupLinesIntoPassages({
    lines,
    chatId: "eval",
    fileId: meta.id,
    fileLabel: meta.id,
    page: 1,
    startOrder: 1,
    startPassageNumber: 1,
  });
  const sentText = norm(passages.map((p) => p.text).join(" "));
  let idLeaks = 0;
  for (const ident of meta.identity) {
    if (sentText.includes(norm(ident))) idLeaks++;
  }

  return {
    valHits,
    rangeHits,
    flagHits,
    totalTests: meta.tests.length,
    idLeaks,
    totalIds: meta.identity.length,
  };
}

function median(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

async function readEnhanced(baseUrl: string, imgPath: string): Promise<{ lines: ReadLine[]; ms: number }> {
  const bytes = fs.readFileSync(imgPath);
  let delay = 4000;
  for (let attempt = 0; attempt < 5; attempt++) {
    const form = new FormData();
    form.append("image", new Blob([bytes], { type: "image/png" }), path.basename(imgPath));
    form.append("docLang", "en");
    const t0 = performance.now();
    const res = await fetch(`${baseUrl}/api/read-page`, { method: "POST", body: form });
    const ms = Math.round(performance.now() - t0);
    if (res.status === 429 || res.status >= 500) {
      const ra = Number(res.headers.get("retry-after") ?? "0");
      await sleep(Math.min(60_000, ra > 0 ? ra * 1000 : delay));
      delay = Math.min(60_000, delay * 2);
      continue;
    }
    if (!res.ok) throw new Error(`/api/read-page failed (${res.status}): ${await res.text()}`);
    const j = (await res.json()) as ReadPageResponse;
    return { lines: j.lines, ms };
  }
  throw new Error("/api/read-page exhausted retries");
}

async function waitForUiServer(url: string, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(400);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const apiBaseUrl = process.env.SMOKE_BASE_URL ?? "https://carethesis.carethesis.workers.dev";
  const uiBaseUrl = process.env.UI_BASE_URL ?? "http://localhost:5199";
  const proc = process.env.UI_BASE_URL
    ? null
    : spawn("npx", ["vite", "--config", "vite.e2e.config.ts", "--port", "5199"], { stdio: "ignore" });
  if (proc) await waitForUiServer(uiBaseUrl);

  const gtPath = path.resolve("eval/reading-synthetic/ground-truth.json");
  if (!fs.existsSync(gtPath)) {
    throw new Error("Run scripts/make-synthetic-reports.ts first.");
  }
  const gt = JSON.parse(fs.readFileSync(gtPath, "utf8")) as { seed: number; reports: SynthReportMeta[] };
  fs.mkdirSync(".finish/progress", { recursive: true });
  fs.mkdirSync(".finish/results", { recursive: true });

  const progress: Record<
    string,
    { enh?: { lines: ReadLine[]; ms: number }; priv?: { lines: ReadLine[]; ms: number } }
  > = fs.existsSync(PROG_PATH) ? JSON.parse(fs.readFileSync(PROG_PATH, "utf8")) : {};

  console.log(`Reading eval: ${gt.reports.length} synthetic reports (API=${apiBaseUrl}). Estimated runtime: ~3-5 min.`);

  // Private mode via headless Chromium (/dev/read-check page)
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
  await page.route("**/api/read-page", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        legibility: "good",
        language: "en",
        patientSpecies: "human",
        lines: [],
        provider: "groq",
        model: "mock",
      }),
    }),
  );

  const privateOnly = process.argv.includes("--private-only");

  try {
    for (const r of gt.reports) {
      progress[r.id] = progress[r.id] ?? {};
      const imgPath = path.resolve("eval/reading-synthetic", r.file);

      if (!privateOnly && !progress[r.id].enh) {
        progress[r.id].enh = await readEnhanced(apiBaseUrl, imgPath);
        fs.writeFileSync(PROG_PATH, JSON.stringify(progress, null, 2));
        console.log(`  [${r.id}] Enhanced: ${progress[r.id].enh!.lines.length} lines (${progress[r.id].enh!.ms}ms)`);
        await sleep(2500);
      }

      if (!progress[r.id].priv) {
        await page.goto(`${uiBaseUrl}/dev/read-check`);
        await page.locator('input[type="file"]').setInputFiles(imgPath);
        const cmpBtn = page.getByRole("button", { name: /Compare with Tesseract/i });
        await cmpBtn.waitFor({ state: "visible", timeout: 20_000 });
        const t0 = performance.now();
        await cmpBtn.click();
        await page.getByText(/Avg confidence:/i).waitFor({ state: "visible", timeout: 60_000 });
        const ms = Math.round(performance.now() - t0);
        const text = await page.locator("pre").first().innerText();
        const lines: ReadLine[] = text
          .split(/\n+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((line) => ({ kind: "text" as const, text: line }));
        progress[r.id].priv = { lines, ms };
        fs.writeFileSync(PROG_PATH, JSON.stringify(progress, null, 2));
        console.log(`  [${r.id}] Private OCR: ${lines.length} lines (${ms}ms)`);
      }
    }
  } finally {
    await browser.close();
    proc?.kill();
  }

  const summarize = (mode: "enh" | "priv") => {
    const out: Record<string, unknown> = {};
    const allMs: number[] = [];
    for (const lvl of ["clean", "mild", "hard"] as const) {
      const sub = gt.reports.filter((r) => r.level === lvl);
      let vh = 0, rh = 0, fh = 0, tt = 0, il = 0, ti = 0;
      for (const r of sub) {
        const entry = progress[r.id]?.[mode];
        if (!entry) continue;
        allMs.push(entry.ms);
        const s = scoreReport(entry.lines, r);
        vh += s.valHits;
        rh += s.rangeHits;
        fh += s.flagHits;
        tt += s.totalTests;
        il += s.idLeaks;
        ti += s.totalIds;
      }
      out[lvl] = {
        reports: sub.length,
        valueAccuracy: prop(vh, tt),
        rangeAccuracy: prop(rh, tt),
        flagAccuracy: prop(fh, tt),
        identityLeakRate: prop(il, ti),
      };
    }
    return { levels: out, medianLatencySec: Number((((median(allMs) ?? 0) / 1000)).toFixed(2)) };
  };

  const hasEnh = gt.reports.some((r) => Boolean(progress[r.id]?.enh));
  const enhSum = hasEnh ? summarize("enh") : null;
  const privSum = summarize("priv");
  const result = {
    measuredAt: new Date().toISOString(),
    seed: gt.seed,
    enhanced: enhSum ? enhSum.levels : null,
    private: privSum.levels,
    medianLatencySec: {
      enhanced: enhSum ? enhSum.medianLatencySec : null,
      private: privSum.medianLatencySec,
    },
  };
  fs.writeFileSync(".finish/results/reading.json", JSON.stringify(result, null, 2));
  console.log("\nReading Evaluation complete -> .finish/results/reading.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
