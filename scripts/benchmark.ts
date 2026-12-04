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
  text: string;
}

async function postAdmin<T>(path: string, body: unknown = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Token": ADMIN_TOKEN,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`${path} failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as T;
}

async function main(): Promise<void> {
  const fileArg = process.argv[2] ?? "eval/starter-benchmark.json";
  const items = JSON.parse(await readFile(resolve(fileArg), "utf8")) as BenchItem[];
  const runId = `bench-${Date.now()}`;

  console.log(`Resetting cache before benchmark ${runId}...`);
  await postAdmin("/api/admin/cache/reset");

  const seeds = items.filter((i) => i.role === "seed");
  const probes = items.filter((i) => i.role === "probe");

  console.log(`Running ${seeds.length} seeds in batches of 4...`);
  for (let i = 0; i < seeds.length; i += 4) {
    const batch = seeds.slice(i, i + 4);
    const res = await postAdmin<{ results: Array<{ id: string; outcome: string; label: string }> }>(
      "/api/admin/benchmark/run",
      { runId, items: batch },
    );
    for (const r of res.results) {
      console.log(`  Seed ${r.id}: ${r.outcome} (label=${r.label})`);
    }
    if (i + 4 < seeds.length) {
      await new Promise((r) => setTimeout(r, 4500));
    }
  }

  // Wait for Vectorize indexing of seeded cache entries by polling the first probe (no LLM cost).
  if (probes.length > 0) {
    console.log("Waiting for Vectorize indexing...");
    const pollStart = Date.now();
    while (Date.now() - pollStart < 240_000) {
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
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }

  console.log(`Running ${probes.length} probes in batches of 4...`);
  for (let i = 0; i < probes.length; i += 4) {
    const batch = probes.slice(i, i + 4);
    const res = await postAdmin<{
      results: Array<{ id: string; score: number | null; matchedGrp: string | null }>;
    }>("/api/admin/benchmark/run", { runId, items: batch });
    for (const r of res.results) {
      console.log(`  Probe ${r.id}: score=${r.score}, matchedGrp=${r.matchedGrp}`);
    }
  }

  const summary = await postAdmin<{
    chosenThreshold: number;
    avgCacheMs: number | null;
    avgFreshMs: number | null;
    estSavedTokens: number;
    sweep: Array<{
      threshold: number;
      hits: number;
      wrongHits: number;
      trapHits: number;
      probeCount: number;
      hitRate: number | null;
      wrongHitRate: number | null;
    }>;
  }>("/api/admin/benchmark/finish", { runId });

  console.log(`\nBenchmark ${runId} Summary (threshold=${summary.chosenThreshold}):`);
  console.log(
    `Avg cache lookup: ${summary.avgCacheMs?.toFixed(0) ?? "n/a"} ms | Avg fresh: ${summary.avgFreshMs?.toFixed(0) ?? "n/a"} ms | Est saved tokens: ${summary.estSavedTokens}\n`,
  );
  console.log("THRESH | HITS | WRONG | TRAPS | HIT_RATE | WRONG_HIT_RATE");
  console.log("-------+------+-------+-------+----------+---------------");
  for (const s of summary.sweep) {
    const hr = s.hitRate !== null ? `${(s.hitRate * 100).toFixed(0)}%` : "n/a";
    const whr = s.wrongHitRate !== null ? `${(s.wrongHitRate * 100).toFixed(0)}%` : "n/a";
    console.log(
      `${s.threshold.toFixed(2).padEnd(6)} | ${String(s.hits).padStart(4)} | ${String(s.wrongHits).padStart(5)} | ${String(s.trapHits).padStart(5)} | ${hr.padStart(8)} | ${whr.padStart(14)}`,
    );
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
