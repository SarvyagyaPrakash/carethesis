import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://localhost:5173";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? "";

interface EvalPairInput {
  id?: string;
  split?: "dev" | "test";
  lang: string;
  kind: "paraphrase" | "trap";
  expected: "same" | "different";
  question: string;
  text_a: string;
  text_b: string;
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
  const fileArg = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : undefined;
  const split = parseFlag("--split") as "dev" | "test" | undefined;
  const langFilter = parseFlag("--lang");
  const outArg = parseFlag("--out");

  if (fileArg) {
    const raw = JSON.parse(await readFile(resolve(fileArg), "utf8")) as
      | EvalPairInput[]
      | { pairs?: EvalPairInput[] };
    let pairs = Array.isArray(raw) ? raw : (raw.pairs ?? []);
    if (split) pairs = pairs.filter((p) => p.split === split);
    if (langFilter) pairs = pairs.filter((p) => p.lang === langFilter);
    const estSec = Math.ceil(pairs.length * 2.2);
    console.log(
      `Seeding ${pairs.length} eval pairs from ${fileArg} (split=${split ?? "all"}, lang=${langFilter ?? "all"}). Estimated runtime: ~${estSec}s`,
    );
    const seeded = await postAdmin<{ inserted: number }>("/api/admin/eval/seed", { pairs });
    console.log(`Seeded ${seeded.inserted} eval pairs.`);
  }

  mkdirSync(".finish/progress", { recursive: true });
  const progKey = `${fileArg ? fileArg.replace(/[^a-z0-9]+/gi, "_") : "db"}_${split ?? "all"}_${langFilter ?? "all"}`;
  const progFile = `.finish/progress/eval-${progKey}.json`;

  const state: { runId: string; after: number; processed: number } = existsSync(progFile)
    ? (JSON.parse(readFileSync(progFile, "utf8")) as { runId: string; after: number; processed: number })
    : { runId: `eval-${Date.now()}`, after: 0, processed: 0 };

  while (true) {
    const step = await postAdmin<{ processed: number; nextAfter: number | null }>(
      "/api/admin/eval/run",
      { runId: state.runId, after: state.after, limit: 4 },
    );
    state.processed += step.processed;
    if (step.nextAfter === null) {
      writeFileSync(progFile, JSON.stringify({ ...state, done: true }, null, 2));
      break;
    }
    state.after = step.nextAfter;
    writeFileSync(progFile, JSON.stringify(state, null, 2));
    await sleep(6000);
  }

  const fin = await postAdmin<{
    overall: {
      pairCount: number;
      catchRate: number | null;
      falseAlarmRate: number | null;
      unclearRate: number | null;
      agreement: number | null;
      kappa: number | null;
    };
    byLang: Array<{
      lang: string;
      pairCount: number;
      catchRate: number | null;
      falseAlarmRate: number | null;
      unclearRate?: number | null;
      agreement: number | null;
      kappa: number | null;
    }>;
  }>("/api/admin/eval/finish", { runId: state.runId });

  if (outArg) {
    writeFileSync(resolve(outArg), JSON.stringify(fin, null, 2));
  }

  const fmt = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
  console.log(`\nEval ${state.runId} (${state.processed} pairs evaluated):\n`);
  console.log("SCOPE   | PAIRS | CATCH_RATE | FALSE_ALARM | AGREEMENT | KAPPA");
  console.log("--------+-------+------------+-------------+-----------+------");
  console.log(
    `${"overall".padEnd(7)} | ${String(fin.overall.pairCount).padStart(5)} | ${fmt(fin.overall.catchRate).padStart(10)} | ${fmt(fin.overall.falseAlarmRate).padStart(11)} | ${fmt(fin.overall.agreement).padStart(9)} | ${(fin.overall.kappa?.toFixed(3) ?? "n/a").padStart(5)}`,
  );
  for (const row of fin.byLang) {
    console.log(
      `${row.lang.padEnd(7)} | ${String(row.pairCount).padStart(5)} | ${fmt(row.catchRate).padStart(10)} | ${fmt(row.falseAlarmRate).padStart(11)} | ${fmt(row.agreement).padStart(9)} | ${(row.kappa?.toFixed(3) ?? "n/a").padStart(5)}`,
    );
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
