import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://localhost:5173";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? "";

interface BenchItem {
  id: string;
  group: string;
  role: "seed" | "probe";
  trap?: boolean;
  lang: string;
  split?: "dev" | "test";
  text: string;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function postAdmin<T>(path: string, body: unknown = {}): Promise<T> {
  let delay = 4000;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Token": ADMIN_TOKEN,
      },
      body: JSON.stringify(body),
    });
    if (res.status === 429 || res.status >= 500) {
      const ra = Number(res.headers.get("retry-after") ?? "0");
      const waitMs = Math.min(60_000, ra > 0 ? ra * 1000 : delay);
      await sleep(waitMs);
      delay = Math.min(60_000, delay * 2);
      continue;
    }
    if (!res.ok) {
      throw new Error(`${path} failed (${res.status}): ${await res.text()}`);
    }
    return (await res.json()) as T;
  }
  throw new Error(`${path} failed after retries`);
}

function parseFlag(name: string): string | undefined {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  return undefined;
}

async function main(): Promise<void> {
  const fileArg =
    process.argv[2] && !process.argv[2].startsWith("--")
      ? process.argv[2]
      : "eval/starter-benchmark.json";
  const split = parseFlag("--split") as "dev" | "test" | undefined;
  const langFilter = parseFlag("--lang");
  const thresholdArg = parseFlag("--threshold");
  const outArg = parseFlag("--out");
  const noAudit = process.argv.includes("--no-audit");

  const raw = JSON.parse(await readFile(resolve(fileArg), "utf8")) as
    | BenchItem[]
    | { items?: BenchItem[] };
  let items = Array.isArray(raw) ? raw : (raw.items ?? []);
  if (split) items = items.filter((i) => i.split === split);
  if (langFilter) items = items.filter((i) => i.lang === langFilter);

  const seeds = items.filter((i) => i.role === "seed");
  const probes = items.filter((i) => i.role === "probe");
  const estSec = Math.ceil(seeds.length * 4 + probes.length * 0.5 + (noAudit ? 0 : probes.length * 3));

  mkdirSync(".finish/progress", { recursive: true });
  const runId = `bench-${langFilter ?? "all"}-${split ?? "all"}-${Date.now()}`;

  console.log(
    `Benchmark ${runId}: ${seeds.length} seeds, ${probes.length} probes (split=${split ?? "all"}, lang=${langFilter ?? "all"}). Estimated runtime: ~${estSec}s`,
  );
  await postAdmin("/api/admin/cache/reset");

  let seededCount = 0;
  const seedLatencies: number[] = [];
  const seedResults: Array<{ id: string; group: string; outcome: string; label: string }> = [];
  console.log(`Running ${seeds.length} seeds in batches of 2...`);
  for (let i = 0; i < seeds.length; i += 2) {
    const batch = seeds.slice(i, i + 2);
    const res = await postAdmin<{ results: Array<{ id: string; outcome: string; label: string; latencyMs?: number }> }>(
      "/api/admin/benchmark/run",
      { runId, items: batch },
    );
    batch.forEach((b, idx) => {
      const r = res.results[idx];
      if (!r) return;
      if (r.outcome === "seeded") seededCount++;
      seedResults.push({ id: r.id, group: b.group, outcome: r.outcome, label: r.label });
      console.log(`  Seed ${r.id}: ${r.outcome} (label=${r.label})`);
    });
    if (i + 2 < seeds.length) await sleep(3500);
  }

  if (probes.length > 0 && seededCount > 0) {
    console.log(`Waiting for Vectorize indexing (${seededCount} seeded)...`);
    const pollStart = Date.now();
    await sleep(8000);
    while (Date.now() - pollStart < 180_000) {
      const check = await postAdmin<{
        results: Array<{ id: string; score: number | null; matchedGrp: string | null }>;
      }>("/api/admin/benchmark/run", { runId, items: [probes[0]] });
      const top = check.results[0];
      if (top?.score !== null && top.score >= 0.7) {
        console.log(
          `Vectorize ready in ${((Date.now() - pollStart) / 1000).toFixed(1)}s (probe ${top.id} score=${top.score})`,
        );
        break;
      }
      await sleep(10_000);
    }
  } else if (probes.length > 0) {
    console.log("0 seeds cached — skipping Vectorize wait.");
  }

  const textsMap: Record<string, string> = {};
  for (const p of probes) textsMap[p.id] = p.text;

  const probeResults: Array<{ id: string; group: string; trap: boolean; score: number | null; matchedGrp: string | null }> = [];
  console.log(`Running ${probes.length} probes in batches of 4...`);
  for (let i = 0; i < probes.length; i += 4) {
    const batch = probes.slice(i, i + 4);
    const res = await postAdmin<{
      results: Array<{ id: string; score: number | null; matchedGrp: string | null }>;
    }>("/api/admin/benchmark/run", { runId, items: batch });
    batch.forEach((b, idx) => {
      const r = res.results[idx];
      if (!r) return;
      probeResults.push({
        id: r.id,
        group: b.group,
        trap: Boolean(b.trap),
        score: r.score,
        matchedGrp: r.matchedGrp,
      });
      console.log(`  Probe ${r.id}: score=${r.score}, matchedGrp=${r.matchedGrp}`);
    });
  }

  if (!noAudit) {
    console.log("Running shadow audit on hit probes...");
    for (let step = 0; step < 30; step++) {
      const a = await postAdmin<{ audited: number }>("/api/admin/benchmark/audit", {
        runId,
        limit: 2,
        texts: textsMap,
      });
      if (a.audited === 0) break;
      await sleep(4000);
    }
  }

  const summary = await postAdmin<{
    chosenThreshold: number;
    avgCacheMs: number | null;
    avgFreshMs: number | null;
    estSavedTokens: number;
    trueWrongHits?: number;
    judgeCatchOnWrongHits?: number | null;
    judgeFalseAlarmOnCorrectHits?: number | null;
    wrongHitRateAfterShadow?: number | null;
    sweep: Array<{
      threshold: number;
      hits: number;
      wrongHits: number;
      trapHits: number;
      probeCount: number;
      hitRate: number | null;
      wrongHitRate: number | null;
    }>;
  }>("/api/admin/benchmark/finish", {
    runId,
    ...(thresholdArg ? { threshold: Number(thresholdArg) } : {}),
  });

  if (outArg) {
    writeFileSync(
      resolve(outArg),
      JSON.stringify(
        {
          runId,
          lang: langFilter ?? "en",
          split: split ?? "all",
          seededCount,
          seedCount: seeds.length,
          seedResults,
          probeResults,
          seedLatencies,
          ...summary,
        },
        null,
        2,
      ),
    );
  }

  const fmtPct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(0)}%`);
  console.log(`\nBenchmark ${runId} Summary (chosenThreshold=${summary.chosenThreshold}):`);
  console.log(
    `Avg cache: ${summary.avgCacheMs !== null ? `${Math.round(summary.avgCacheMs)} ms` : "n/a"} | Avg fresh: ${summary.avgFreshMs !== null ? `${Math.round(summary.avgFreshMs)} ms` : "n/a"} | Est. tokens saved: ${summary.estSavedTokens}`,
  );
  console.log(
    `Shadow: trueWrongHits=${summary.trueWrongHits ?? 0}, judgeCatch=${fmtPct(summary.judgeCatchOnWrongHits ?? null)}, wrongAfterShadow=${fmtPct(summary.wrongHitRateAfterShadow ?? null)}`,
  );
  console.log("\nTHRESH | HITS | WRONG | TRAPS | HIT_RATE | WRONG_HIT_RATE");
  console.log("-------+------+-------+-------+----------+---------------");
  for (const row of summary.sweep) {
    console.log(
      `${row.threshold.toFixed(2).padEnd(6)} | ${String(row.hits).padStart(4)} | ${String(row.wrongHits).padStart(5)} | ${String(row.trapHits).padStart(5)} | ${fmtPct(row.hitRate).padStart(8)} | ${fmtPct(row.wrongHitRate).padStart(14)}`,
    );
  }

  // Keep local/dev cache clean after benchmark per Appendix D
  await postAdmin("/api/admin/cache/reset");
  if (!existsSync(".finish/progress")) mkdirSync(".finish/progress", { recursive: true });
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
