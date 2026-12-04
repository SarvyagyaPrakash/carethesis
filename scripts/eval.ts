import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://localhost:5173";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? "";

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
  const fileArg = process.argv[2];
  if (fileArg) {
    const pairs = JSON.parse(await readFile(resolve(fileArg), "utf8"));
    const seeded = await postAdmin<{ inserted: number }>("/api/admin/eval/seed", { pairs });
    console.log(`Seeded ${seeded.inserted} eval pairs from ${fileArg}.`);
  }

  const runId = `eval-${Date.now()}`;
  let after = 0;
  let totalProcessed = 0;

  while (true) {
    const step = await postAdmin<{ processed: number; nextAfter: number | null }>(
      "/api/admin/eval/run",
      { runId, after, limit: 8 },
    );
    totalProcessed += step.processed;
    if (step.nextAfter === null) break;
    after = step.nextAfter;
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
      agreement: number | null;
      kappa: number | null;
    }>;
  }>("/api/admin/eval/finish", { runId });

  const fmt = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
  console.log(`\nEval ${runId} (${totalProcessed} pairs evaluated):\n`);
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
