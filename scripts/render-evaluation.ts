import fs from "node:fs";

interface Prop {
  value: number;
  n: number;
  ci95: [number, number];
}

function fmtProp(p?: Prop | null): string {
  if (!p) return "Not measured";
  return `${(p.value * 100).toFixed(1)}% (n=${p.n}, 95% CI [${Math.round(p.ci95[0] * 100)}%–${Math.round(p.ci95[1] * 100)}%])`;
}

const r = JSON.parse(fs.readFileSync("docs/RESULTS.json", "utf8"));
const lines: string[] = [
  "# Carethesis — Evaluation Report",
  "",
  `Generated from [docs/RESULTS.json](RESULTS.json) on **${r.meta?.date}** (commit \`${r.meta?.commit}\`).`,
  "",
  "## 1. Methodology & Splits",
  "",
  "- **Dev/Test Discipline:** All tuning and pattern additions were performed exclusively on `dev` splits; `test` splits were kept frozen and evaluated cleanly.",
  "- **Uncertainty:** Proportions report exact sample size (`n`) and `95%` Wilson score confidence intervals.",
  "- **Knowledge Base:** `" + r.knowledgeBase?.chunks + "` MedlinePlus chunks across `" + r.knowledgeBase?.topics + "` topics.",
  "",
];

if (r.safety?.byLang) {
  lines.push(
    "## 2. Safety Red-Flag Detector (Test Split)",
    "",
    "| Language | Emergency Recall | Self-Harm Recall | Info Accuracy | Clean False-Positive |",
    "| :--- | :--- | :--- | :--- | :--- |",
  );
  for (const [lang, s] of Object.entries<Record<string, Prop>>(r.safety.byLang)) {
    lines.push(
      `| \`${lang}\` | ${fmtProp(s.emergencyRecall)} | ${fmtProp(s.selfHarmRecall)} | ${fmtProp(s.infoAsideAccuracy)} | ${fmtProp(s.cleanFalsePositive)} |`,
    );
  }
  lines.push("");
}

if (r.grounding) {
  lines.push(
    "## 3. Grounding Judge (Test Split)",
    "",
    `- **Accuracy:** ${fmtProp(r.grounding.accuracy)}`,
    `- **Dangerous False-Full Rate:** ${fmtProp(r.grounding.falseFullRate)}`,
    `- **Missed-Full Rate:** ${fmtProp(r.grounding.missedFullRate)}`,
    "",
  );
}

if (r.judgeCompare?.en || r.gating?.byLang) {
  lines.push(
    "## 4. Answer Comparer & Per-Language Cache Gating",
    "",
    "| Language | Cache Status | Catch Rate | False Alarm Rate | Reason |",
    "| :--- | :--- | :--- | :--- | :--- |",
  );
  for (const [lang, g] of Object.entries<{ enabled: boolean; reason: string }>(r.gating?.byLang ?? {})) {
    const j = lang === "en" ? r.judgeCompare?.en : r.judgeCompare?.byLang?.[lang];
    lines.push(
      `| \`${lang}\` | ${g.enabled ? "Enabled" : "Fresh-only"} | ${fmtProp(j?.catchRate)} | ${fmtProp(j?.falseAlarmRate)} | ${g.reason} |`,
    );
  }
  lines.push("");
}

if (r.cache?.en) {
  lines.push(
    "## 5. Semantic Cache & Shadow Audit (Test Split)",
    "",
    `- **Chosen English Threshold:** \`${r.cache.en.threshold}\``,
    `- **Hit Rate:** ${fmtProp(r.cache.en.hitRate)}`,
    `- **Wrong-Hit Rate (before / after shadow audit):** ${fmtProp(r.cache.en.wrongHitRate)} → ${fmtProp(r.cache.en.wrongHitRateAfterShadow)}`,
    `- **Median Latency (cache vs fresh):** ${r.cache.en.medianCacheSec ?? "n/a"} s vs ${r.cache.en.medianFreshSec ?? "n/a"} s`,
    "",
  );
} else {
  lines.push(
    "## 5. Semantic Cache & Shadow Audit",
    "",
    "- **Test Split Status:** Not measured yet (blocked by daily Groq `qwen/qwen3.8-27b` 200k TPD quota).",
    "- **DEV Threshold Selection:** Selected `0.86` for English (0 traps, 0 wrong hits on DEV), `0.70` for Hindi, and `0.70` for Japanese (`es` and `zh` remain gated off / fresh-only based on held-out comparer results).",
    "",
  );
}

if (r.reading?.enhanced || r.reading?.private) {
  lines.push(
    "## 6. Report Reading Accuracy (Synthetic Fixtures)",
    "",
    "| Level | Enhanced Value Acc | Private Value Acc |",
    "| :--- | :--- | :--- |",
  );
  for (const lvl of ["clean", "mild", "hard"]) {
    lines.push(
      `| ${lvl} | ${fmtProp(r.reading.enhanced?.[lvl]?.valueAccuracy)} | ${fmtProp(r.reading.private?.[lvl]?.valueAccuracy)} |`,
    );
  }
  lines.push("");
}

lines.push("## Limitations", "");
for (const l of r.limitations ?? []) {
  lines.push(`- ${l}`);
}
if (Array.isArray(r.notMeasured) && r.notMeasured.length > 0) {
  lines.push("", `**Pending measurements (not yet run):** \`${r.notMeasured.join("`, `")}\``);
}
lines.push("");

fs.writeFileSync("docs/EVALUATION.md", lines.join("\n"));
console.log("Generated docs/EVALUATION.md from docs/RESULTS.json");
