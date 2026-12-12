import fs from "node:fs";
import path from "node:path";

interface PkgJson {
  name?: string;
  version?: string;
  license?: string | { type?: string };
  dependencies?: Record<string, string>;
}

const rootPkg = JSON.parse(fs.readFileSync("package.json", "utf8")) as PkgJson;
const prodDeps = Object.keys(rootPkg.dependencies ?? {}).sort();

const rows: string[] = [
  "# Third-Party Production Dependencies",
  "",
  "Generated automatically from `package.json` and `node_modules/*/package.json`.",
  "",
  "| Package | Version | License |",
  "| :--- | :--- | :--- |",
];

for (const name of prodDeps) {
  const pkgPath = path.join("node_modules", name, "package.json");
  if (!fs.existsSync(pkgPath)) {
    rows.push(`| \`${name}\` | — | Unknown |`);
    continue;
  }
  const p = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as PkgJson;
  const lic =
    typeof p.license === "string"
      ? p.license
      : typeof p.license === "object" && p.license?.type
        ? p.license.type
        : "See package";
  rows.push(`| \`${name}\` | \`${p.version ?? "?"}\` | ${lic} |`);
}

rows.push(
  "",
  "## Public Knowledge & AI Resources",
  "",
  "- **MedlinePlus Health Topics (U.S. National Library of Medicine):** Public domain health reference summaries (`knowledge/SOURCES.md`).",
  "- **Tesseract.js traineddata:** Open-source LSTM language data loaded on demand in Private OCR mode.",
  "",
);

fs.writeFileSync("docs/THIRD_PARTY.md", rows.join("\n"));
console.log(`Wrote docs/THIRD_PARTY.md (${prodDeps.length} production packages).`);
