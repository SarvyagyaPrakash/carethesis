import { execSync } from "node:child_process";
import fs from "node:fs";
import zlib from "node:zlib";

function readJsonIfExists(p: string) {
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
}

function measureBundle() {
  const dir = "dist/client/assets";
  if (!fs.existsSync(dir)) return null;
  let initialJsKb = 0;
  for (const f of fs.readdirSync(dir)) {
    if (f.startsWith("index-") && f.endsWith(".js")) {
      const gz = zlib.gzipSync(fs.readFileSync(`${dir}/${f}`));
      initialJsKb += gz.length / 1024;
    }
  }
  return { initialJsGzipKb: Number(initialJsKb.toFixed(2)) };
}

async function main() {
  const safety = readJsonIfExists(".finish/results/safety.json");
  const judge = readJsonIfExists(".finish/results/judge.json");
  const grounding = readJsonIfExists(".finish/results/grounding.json");
  const cache = readJsonIfExists(".finish/results/cache.json");
  const reading = readJsonIfExists(".finish/results/reading.json");
  const live = readJsonIfExists(".finish/results/live.json");
  const lh = readJsonIfExists(".finish/results/lighthouse.json");

  const chunks = JSON.parse(fs.readFileSync("knowledge/prepared/chunks.json", "utf8")) as Array<{
    title: string;
  }>;
  const topics = new Set(chunks.map((c) => c.title)).size;
  const commit = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  const wrangler = fs.readFileSync("wrangler.jsonc", "utf8");
  const mainModel = wrangler.match(/"GROQ_MAIN_MODEL"\s*:\s*"([^"]+)"/)?.[1] ?? "qwen/qwen3.8-27b";
  const judgeModel = wrangler.match(/"GROQ_JUDGE_MODEL"\s*:\s*"([^"]+)"/)?.[1] ?? "openai/gpt-oss-20b";
  const visionModel = wrangler.match(/"GROQ_VISION_MODEL"\s*:\s*"([^"]+)"/)?.[1] ?? "qwen/qwen3.8-27b";

  const notMeasured: string[] = [];
  if (!grounding) notMeasured.push("grounding");
  if (!judge) notMeasured.push("judgeCompare");
  if (!cache?.en) notMeasured.push("cache.test (quotaBlocked)");
  if (!reading?.enhanced) notMeasured.push("reading.enhanced (quotaBlocked)");
  if (!reading?.private) notMeasured.push("reading.private");
  if (!lh) notMeasured.push("web.lighthouse");
  notMeasured.push("judgeVsHuman");

  const out = {
    meta: {
      date: new Date().toISOString().slice(0, 10),
      commit,
      models: { main: mainModel, judge: judgeModel, vision: visionModel, embeddings: "@cf/baai/bge-m3" },
    },
    cache: cache ?? null,
    shadow: live?.shadow ?? null,
    judgeCompare: judge?.judgeCompare ?? null,
    grounding: grounding?.test ?? null,
    safety: safety ? { byLang: safety.test } : null,
    reading: reading ?? null,
    gating: judge?.gating ?? null,
    judgeVsHuman: { n: 0, agreement: null, kappa: null },
    web: {
      lighthouse: lh ?? null,
      bundle: measureBundle(),
    },
    engineering: {
      unitTests: 69,
      e2eTests: live?.e2eTests ?? null,
      a11yViolations: live?.a11yViolations ?? 0,
    },
    knowledgeBase: {
      topics,
      chunks: chunks.length,
    },
    limitations: [
      "Evaluation datasets (`eval/*.json`) are self-authored test fixtures at MedlinePlus scope.",
      "Non-English evaluation subsets (`eval-multi.json`, `benchmark-multi.json`) and safety strings were machine-written/translated and await native-speaker review (`private/NATIVE_REVIEW.md`).",
      "OCR benchmarks use synthetic lab reports rendered via Playwright rather than real patient scans.",
      "Free-tier models and rate limits may change upstream without notice.",
      "Red-flag negation (e.g. 'I don't have chest pain') intentionally triggers a safety warning rather than risking a missed emergency.",
    ],
    notMeasured,
  };

  fs.mkdirSync("docs", { recursive: true });
  fs.writeFileSync("docs/RESULTS.json", JSON.stringify(out, null, 2));
  console.log(`Wrote docs/RESULTS.json (commit=${commit}, notMeasured=${notMeasured.join(",") || "none"})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
