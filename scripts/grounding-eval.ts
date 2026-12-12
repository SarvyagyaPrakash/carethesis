import fs from "node:fs";
import path from "node:path";
import type { Support } from "../shared/types";
import { wilson } from "../worker/lib/stats";
import { extractNumbers, toAsciiDigits } from "../worker/lib/text";
import { judgeGrounding } from "../worker/services/judge";

interface GroundingItem {
  id: string;
  split: "dev" | "test";
  lang: string;
  expected: Support;
  passages: Array<{ id: string; text: string }>;
  answer: string;
}

const PROG_PATH = path.resolve(".finish/progress/grounding.json");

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

function hasUnsupportedNum(answer: string, passages: Array<{ text: string }>): boolean {
  const passageText = passages.map((p) => toAsciiDigits(p.text)).join(" ");
  const passageNums = new Set(extractNumbers(passageText));
  const answerAscii = toAsciiDigits(answer);
  const significant = answerAscii.match(/\d{2,}|\d+[.,]\d+/g) ?? [];
  for (const raw of significant) {
    const norm = raw.replace(",", ".");
    if (!passageNums.has(norm) && !passageText.includes(norm)) return true;
  }
  return false;
}

function scoreSplit(rows: Array<{ expected: Support; predicted: Support }>) {
  const confusion: Record<Support, Record<Support, number>> = {
    full: { full: 0, partial: 0, none: 0 },
    partial: { full: 0, partial: 0, none: 0 },
    none: { full: 0, partial: 0, none: 0 },
  };
  let correct = 0;
  let nonFull = 0;
  let falseFull = 0;
  let trueFull = 0;
  let missedFull = 0;

  for (const r of rows) {
    confusion[r.expected][r.predicted]++;
    if (r.expected === r.predicted) correct++;
    if (r.expected !== "full") {
      nonFull++;
      if (r.predicted === "full") falseFull++;
    } else {
      trueFull++;
      if (r.predicted !== "full") missedFull++;
    }
  }

  return {
    n: rows.length,
    accuracy: prop(correct, rows.length),
    falseFullRate: prop(falseFull, nonFull),
    missedFullRate: prop(missedFull, trueFull),
    confusion,
  };
}

async function main() {
  const splitArg = process.argv.includes("--split")
    ? process.argv[process.argv.indexOf("--split") + 1]
    : undefined;
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY missing");

  const env = {
    GROQ_API_KEY: apiKey,
    GROQ_JUDGE_MODEL: process.env.GROQ_JUDGE_MODEL || "openai/gpt-oss-20b",
  };

  const raw = JSON.parse(fs.readFileSync("eval/grounding-eval.json", "utf8")) as {
    items: GroundingItem[];
  };
  const items = splitArg ? raw.items.filter((i) => i.split === splitArg) : raw.items;

  fs.mkdirSync(".finish/progress", { recursive: true });
  fs.mkdirSync(".finish/results", { recursive: true });

  const done: Record<string, Support> = fs.existsSync(PROG_PATH)
    ? (JSON.parse(fs.readFileSync(PROG_PATH, "utf8")) as Record<string, Support>)
    : {};

  const remaining = items.filter((i) => !done[i.id]);
  console.log(
    `Grounding eval: ${items.length} items (${remaining.length} remaining). Estimated runtime: ~${Math.ceil(remaining.length * 3)}s`,
  );

  for (const item of remaining) {
    let predicted: Support = "partial";
    let delay = 4000;
    for (let attempt = 0; attempt < 5; attempt++) {
      const res = await judgeGrounding(
        env,
        item.passages,
        item.answer,
        item.passages.map((p) => p.id),
      );
      if (res.status === "ok" && res.overall) {
        predicted = res.overall;
        if (predicted === "full" && hasUnsupportedNum(item.answer, item.passages)) {
          predicted = "partial";
        }
        break;
      }
      await sleep(delay);
      delay = Math.min(60_000, delay * 2);
    }
    done[item.id] = predicted;
    fs.writeFileSync(PROG_PATH, JSON.stringify(done, null, 2));
    console.log(`  ${item.id} (${item.split}/${item.lang}): expected=${item.expected} -> got=${predicted}`);
    await sleep(1800);
  }

  const devRows = raw.items
    .filter((i) => i.split === "dev" && done[i.id])
    .map((i) => ({ expected: i.expected, predicted: done[i.id] }));
  const testRows = raw.items
    .filter((i) => i.split === "test" && done[i.id])
    .map((i) => ({ expected: i.expected, predicted: done[i.id] }));

  const out = {
    measuredAt: new Date().toISOString(),
    judgeModel: env.GROQ_JUDGE_MODEL,
    dev: scoreSplit(devRows),
    test: scoreSplit(testRows),
  };

  fs.writeFileSync(".finish/results/grounding.json", JSON.stringify(out, null, 2));
  console.log("\nGrounding Test Split Summary:");
  console.log(
    `Accuracy: ${(out.test.accuracy.value * 100).toFixed(1)}% (n=${out.test.n}) | falseFullRate: ${(out.test.falseFullRate.value * 100).toFixed(1)}% (n=${out.test.falseFullRate.n}) | missedFullRate: ${(out.test.missedFullRate.value * 100).toFixed(1)}%`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
