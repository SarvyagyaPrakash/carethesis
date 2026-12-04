import fs from "node:fs";
import path from "node:path";
import { LANGUAGES, type LangCode } from "../shared/constants";

interface BenchmarkItem {
  id: string;
  group: string;
  role: "seed" | "probe";
  trap?: boolean;
  lang: string;
  split: "dev" | "test";
  text: string;
}

interface EvalPair {
  id: string;
  split: "dev" | "test";
  lang: string;
  kind: "paraphrase" | "trap";
  expected: "same" | "different";
  question: string;
  text_a: string;
  text_b: string;
}

const TARGET_LANGS: LangCode[] = ["hi", "es", "bn", "zh", "ja"];
const PROGRESS_PATH = path.resolve("eval/.translate-progress.json");

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function translateBatch(
  texts: string[],
  langName: string,
  apiKey: string,
  model: string,
): Promise<string[]> {
  const out: string[] = [];
  const chunkSize = 8;
  for (let start = 0; start < texts.length; start += chunkSize) {
    const chunk = texts.slice(start, start + chunkSize);
    const keyedInput = Object.fromEntries(chunk.map((t, i) => [String(i), t]));
    let delay = 6000;
    let chunkResult: string[] | null = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 900,
          reasoning_effort: "none",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are a precise medical translator. Translate each string value in the JSON object into natural " +
                langName +
                ". Keep the exact same numeric string keys (\"0\", \"1\", ...). Translate ONLY what is given. Keep all numbers and units exact. Add no extra content. Return ONLY a JSON object with those exact keys.",
            },
            {
              role: "user",
              content: JSON.stringify(keyedInput),
            },
          ],
        }),
      });

      if (res.status === 429 || res.status >= 500) {
        const ra = Number(res.headers.get("retry-after") ?? "0");
        const waitMs = ra > 0 ? Math.min(60000, ra * 1000 + 500) : delay;
        console.warn(`  retrying after ${waitMs}ms (HTTP ${res.status})`);
        await sleep(waitMs);
        delay *= 2;
        continue;
      }
      if (!res.ok) {
        throw new Error(`Groq HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = json.choices?.[0]?.message?.content ?? "";
      const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
      try {
        const parsed = JSON.parse(cleaned) as Record<string, unknown>;
        const arr = chunk.map((_, i) => parsed[String(i)]);
        if (arr.some((v) => typeof v !== "string" || !v.trim())) {
          console.warn(`  missing key in translation object, retrying`);
          await sleep(2000);
          continue;
        }
        chunkResult = arr as string[];
        break;
      } catch {
        console.warn("  invalid JSON from translation model, retrying");
        await sleep(2000);
        continue;
      }
    }
    if (!chunkResult) {
      throw new Error("Groq translation failed after retries");
    }
    out.push(...chunkResult);
    if (start + chunkSize < texts.length) {
      await sleep(3500);
    }
  }
  return out;
}

async function main() {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MAIN_MODEL || "qwen/qwen3.8-27b";
  if (!apiKey) throw new Error("GROQ_API_KEY missing in environment");

  const benchEn = JSON.parse(fs.readFileSync("eval/benchmark-en.json", "utf8")) as {
    items: BenchmarkItem[];
  };
  const evalEn = JSON.parse(fs.readFileSync("eval/eval-en.json", "utf8")) as {
    pairs: EvalPair[];
  };

  // First 12 groups: s1..s12, p1..p12, and first 12 traps (t1..t12)
  const first12Groups = new Set(Array.from({ length: 12 }, (_, i) => `g${i + 1}`));
  const benchSeedsAndProbes = benchEn.items.filter(
    (i) => (i.role === "seed" || !i.trap) && first12Groups.has(i.group),
  );
  const benchTraps = benchEn.items.filter((i) => i.trap && i.id.startsWith("t")).slice(0, 12);
  const benchSubset = [...benchSeedsAndProbes, ...benchTraps];

  const evalPara = evalEn.pairs.filter((p) => p.kind === "paraphrase").slice(0, 12);
  const evalTrap = evalEn.pairs.filter((p) => p.kind === "trap").slice(0, 12);
  const evalSubset = [...evalPara, ...evalTrap];

  const progress: Record<string, { bench?: BenchmarkItem[]; eval?: EvalPair[] }> = fs.existsSync(
    PROGRESS_PATH,
  )
    ? JSON.parse(fs.readFileSync(PROGRESS_PATH, "utf8"))
    : {};

  // Estimate: 2 batches per language * 5 languages = ~10 calls * ~3s = ~30s
  const remainingLangs = TARGET_LANGS.filter((l) => !progress[l]?.bench || !progress[l]?.eval);
  console.log(
    `Translating ${benchSubset.length} benchmark items + ${evalSubset.length} eval pairs into ${remainingLangs.length} remaining language(s). Estimated runtime: ~${remainingLangs.length * 8}s.`,
  );

  for (const lang of TARGET_LANGS) {
    const langName = LANGUAGES.find((l) => l.code === lang)?.llmName ?? lang;
    progress[lang] = progress[lang] ?? {};

    if (!progress[lang].bench) {
      console.log(`[${lang}] Translating ${benchSubset.length} benchmark items...`);
      const translated = await translateBatch(
        benchSubset.map((i) => i.text),
        langName,
        apiKey,
        model,
      );
      progress[lang].bench = benchSubset.map((item, idx) => ({
        ...item,
        id: `${lang}_${item.id}`,
        lang,
        text: translated[idx],
      }));
      fs.writeFileSync(PROGRESS_PATH, JSON.stringify(progress, null, 2));
      await sleep(1600);
    }

    if (!progress[lang].eval) {
      console.log(`[${lang}] Translating ${evalSubset.length} eval pairs...`);
      const qTrans = await translateBatch(
        evalSubset.map((p) => p.question),
        langName,
        apiKey,
        model,
      );
      await sleep(1600);
      const aTrans = await translateBatch(
        evalSubset.map((p) => p.text_a),
        langName,
        apiKey,
        model,
      );
      await sleep(1600);
      const bTrans = await translateBatch(
        evalSubset.map((p) => p.text_b),
        langName,
        apiKey,
        model,
      );
      progress[lang].eval = evalSubset.map((pair, idx) => ({
        ...pair,
        id: `${lang}_${pair.id}`,
        lang,
        question: qTrans[idx],
        text_a: aTrans[idx],
        text_b: bTrans[idx],
      }));
      fs.writeFileSync(PROGRESS_PATH, JSON.stringify(progress, null, 2));
      await sleep(1600);
    }
  }

  const allBenchMulti = TARGET_LANGS.flatMap((l) => progress[l]?.bench ?? []);
  const allEvalMulti = TARGET_LANGS.flatMap((l) => progress[l]?.eval ?? []);

  fs.writeFileSync(
    "eval/benchmark-multi.json",
    JSON.stringify({ fixture: true, machineTranslated: true, items: allBenchMulti }, null, 2),
  );
  fs.writeFileSync(
    "eval/eval-multi.json",
    JSON.stringify({ fixture: true, machineTranslated: true, pairs: allEvalMulti }, null, 2),
  );

  // Build docs/DATASET_REVIEW.md with 10 random items per language
  const lines: string[] = [
    "# Dataset Translation Review (`benchmark-multi` & `eval-multi`)",
    "",
    "Machine-translated via `qwen/qwen3.8-27b`. Please spot-check 10 random items per language below.",
    "",
  ];
  for (const lang of TARGET_LANGS) {
    const langInfo = LANGUAGES.find((l) => l.code === lang);
    lines.push(`## ${langInfo?.english ?? lang} (\`${lang}\`)`, "");
    lines.push("| ID | English Source | Machine Translation |", "| :--- | :--- | :--- |");
    const items = progress[lang]?.bench ?? [];
    const indices = Array.from({ length: items.length }, (_, i) => i)
      .sort(() => Math.random() - 0.5)
      .slice(0, 10);
    for (const idx of indices) {
      const src = benchSubset[idx]?.text.replace(/\|/g, "\\|") ?? "";
      const tr = items[idx]?.text.replace(/\|/g, "\\|") ?? "";
      lines.push(`| ${items[idx]?.id} | ${src} | ${tr} |`);
    }
    lines.push("");
  }
  fs.writeFileSync("docs/DATASET_REVIEW.md", lines.join("\n"));
  if (fs.existsSync(PROGRESS_PATH)) fs.unlinkSync(PROGRESS_PATH);
  console.log(
    `Done! benchmark-multi=${allBenchMulti.length}, eval-multi=${allEvalMulti.length}, wrote docs/DATASET_REVIEW.md`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
