import fs from "node:fs";
import path from "node:path";
import { cohenKappa, wilson } from "../worker/lib/stats";
import { compareAnswers } from "../worker/services/judge";

interface Pair {
  id?: string;
  split: "dev" | "test";
  lang: string;
  kind: "paraphrase" | "trap";
  expected: "same" | "different";
  question: string;
  text_a: string;
  text_b: string;
}

const PROG_PATH = path.resolve(".finish/progress/judge-compare.json");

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

function scoreRows(rows: Array<{ kind: string; expected: string; verdict: string }>) {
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
  const kappa = cohenKappa(expectedSame, judgedSame);

  return {
    pairCount: rows.length,
    catchRate: prop(caught, traps.length),
    falseAlarmRate: prop(falseAlarms, paras.length),
    unclearRate: prop(unclears, rows.length),
    agreement: prop(correct, rows.length),
    kappa: kappa === null ? null : Number(kappa.toFixed(3)),
  };
}

function loadPairs(): Pair[] {
  const out: Pair[] = [];
  for (const file of ["eval/eval-en.json", "eval/eval-multi.json"]) {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Pair[] | { pairs?: Pair[] };
    const arr = Array.isArray(raw) ? raw : (raw.pairs ?? []);
    arr.forEach((p, idx) => {
      out.push({
        ...p,
        id: p.id ?? `${path.basename(file, ".json")}_${p.lang}_${p.split}_${idx}`,
      });
    });
  }
  return out;
}

async function main() {
  const splitArg = process.argv.includes("--split")
    ? (process.argv[process.argv.indexOf("--split") + 1] as "dev" | "test")
    : undefined;
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY missing");

  const env = {
    GROQ_API_KEY: apiKey,
    GROQ_JUDGE_MODEL: process.env.GROQ_JUDGE_MODEL || "openai/gpt-oss-20b",
  };

  const allPairs = loadPairs();
  const targetPairs = splitArg ? allPairs.filter((p) => p.split === splitArg) : allPairs;

  fs.mkdirSync(".finish/progress", { recursive: true });
  fs.mkdirSync(".finish/results", { recursive: true });

  const done: Record<string, { verdict: string; swapped: boolean }> = fs.existsSync(PROG_PATH)
    ? JSON.parse(fs.readFileSync(PROG_PATH, "utf8"))
    : {};

  const remaining = targetPairs.filter((p) => !done[p.id!] || done[p.id!].verdict === "failed");
  console.log(
    `Comparer eval (${splitArg ?? "all"}): ${targetPairs.length} pairs (${remaining.length} remaining). Estimated runtime: ~${Math.ceil(remaining.length * 2.2)}s`,
  );

  for (const p of remaining) {
    const swapped = Math.random() < 0.5;
    const ansA = swapped ? p.text_b : p.text_a;
    const ansB = swapped ? p.text_a : p.text_b;

    let verdict = "failed";
    let delay = 4000;
    for (let attempt = 0; attempt < 6; attempt++) {
      const res = await compareAnswers(env, p.question, ansA, ansB);
      if (res.status === "ok" && res.verdict) {
        verdict = res.verdict;
        break;
      }
      await sleep(delay);
      delay = Math.min(60_000, delay * 2);
    }
    done[p.id!] = { verdict, swapped };
    fs.writeFileSync(PROG_PATH, JSON.stringify(done, null, 2));
    console.log(`  ${p.id} (${p.lang}/${p.split}/${p.kind}): expected=${p.expected} -> ${verdict}`);
    await sleep(1600);
  }

  // Summarize held-out TEST split (or requested split if test not run yet)
  const langs = ["en", "hi", "es", "bn", "zh", "ja"];
  const evalSplit = allPairs.some((p) => p.split === "test" && done[p.id!]) ? "test" : (splitArg ?? "dev");
  const byLang: Record<string, ReturnType<typeof scoreRows>> = {};
  const gatingByLang: Record<string, { enabled: boolean; reason: string }> = {};

  for (const lang of langs) {
    const rows = allPairs
      .filter((p) => p.lang === lang && p.split === evalSplit && done[p.id!])
      .map((p) => ({ kind: p.kind, expected: p.expected, verdict: done[p.id!].verdict }));
    if (rows.length === 0) continue;
    const s = scoreRows(rows);
    byLang[lang] = s;
    const minPairs = lang === "en" ? 20 : 10;
    const enabled = s.catchRate.value >= 0.8 && s.falseAlarmRate.value <= 0.25 && s.pairCount >= minPairs;
    const reasons: string[] = [];
    if (s.pairCount < minPairs) reasons.push(`pairs ${s.pairCount} < ${minPairs}`);
    if (s.catchRate.value < 0.8) reasons.push(`catch ${(s.catchRate.value * 100).toFixed(1)}% < 80%`);
    if (s.falseAlarmRate.value > 0.25) reasons.push(`FA ${(s.falseAlarmRate.value * 100).toFixed(1)}% > 25%`);
    gatingByLang[lang] = {
      enabled,
      reason: enabled
        ? `catch ${(s.catchRate.value * 100).toFixed(0)}% >= 80%, FA ${(s.falseAlarmRate.value * 100).toFixed(0)}% <= 25% (n=${s.pairCount})`
        : `disabled: ${reasons.join("; ")}`,
    };
  }

  const out = {
    measuredAt: new Date().toISOString(),
    split: evalSplit,
    judgeModel: env.GROQ_JUDGE_MODEL,
    judgeCompare: {
      en: byLang.en ?? null,
      byLang: Object.fromEntries(Object.entries(byLang).filter(([k]) => k !== "en")),
    },
    gating: { byLang: gatingByLang },
  };
  fs.writeFileSync(".finish/results/judge.json", JSON.stringify(out, null, 2));

  console.log(`\nComparer summary (${evalSplit} split):`);
  for (const lang of langs) {
    const s = byLang[lang];
    const g = gatingByLang[lang];
    if (!s) continue;
    console.log(
      `  ${lang}: n=${s.pairCount} | catch=${(s.catchRate.value * 100).toFixed(1)}% | FA=${(s.falseAlarmRate.value * 100).toFixed(1)}% | agree=${(s.agreement.value * 100).toFixed(1)}% | kappa=${s.kappa} | cache=${g.enabled ? "ON" : "OFF"}`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
