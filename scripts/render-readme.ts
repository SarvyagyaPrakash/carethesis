import fs from "node:fs";

const results = JSON.parse(fs.readFileSync("docs/RESULTS.json", "utf8"));
const readme = fs.readFileSync("README.md", "utf8");

function fmtProp(p?: { value: number; n: number; ci95: [number, number] } | null): string {
  if (!p) return "Not measured";
  return `${(p.value * 100).toFixed(1)}% (n=${p.n}, [${Math.round(p.ci95[0] * 100)}–${Math.round(p.ci95[1] * 100)}%])`;
}

const rows: string[] = [
  "<!-- RESULTS:START -->",
  "",
  `Measured from frozen test splits in [docs/RESULTS.json](docs/RESULTS.json) (commit \`${results.meta?.commit}\`, ${results.meta?.date}):`,
  "",
  "| Metric | Result |",
  "| :--- | :--- |",
  `| English emergency safety recall | ${fmtProp(results.safety?.byLang?.en?.emergencyRecall)} |`,
  `| Self-harm recall (6 languages) | ${fmtProp(results.safety?.byLang?.en?.selfHarmRecall)} |`,
  `| English cache hit rate | ${fmtProp(results.cache?.en?.hitRate)} |`,
  `| Wrong-hit rate after shadow audit | ${fmtProp(results.cache?.en?.wrongHitRateAfterShadow)} |`,
  `| Grounding judge false-full rate | ${fmtProp(results.grounding?.falseFullRate)} |`,
  `| Enhanced reading value accuracy (clean) | ${fmtProp(results.reading?.enhanced?.clean?.valueAccuracy)} |`,
  `| Initial client JS bundle | ${results.web?.bundle?.initialJsGzipKb ?? "—"} KB gzip |`,
  "",
  "*Full tables, per-language gating, and confidence intervals: [docs/EVALUATION.md](docs/EVALUATION.md) or `/evaluation`.*",
  "",
  "<!-- RESULTS:END -->",
];

const block = rows.join("\n");
let updated: string;
if (readme.includes("<!-- RESULTS:START -->") && readme.includes("<!-- RESULTS:END -->")) {
  updated = readme.replace(/<!-- RESULTS:START -->[\s\S]*?<!-- RESULTS:END -->/, block);
} else {
  updated = `${readme.trimEnd()}\n\n## Measured Results\n\n${block}\n`;
}

fs.writeFileSync("README.md", updated);
console.log("Updated README.md results block from docs/RESULTS.json");
