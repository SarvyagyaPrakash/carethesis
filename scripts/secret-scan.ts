import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const staged = process.argv.includes("--staged");

const SECRET_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "groq_key", re: /\bgsk_[A-Za-z0-9]{20,}\b/ },
  { name: "hf_token", re: /\bhf_[A-Za-z0-9]{20,}\b/ },
  { name: "private_key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  {
    name: "generic_secret",
    re: /(api[_-]?key|secret|token)\s*[:=]\s*['"]?[A-Za-z0-9_-]{24,}/i,
  },
  {
    name: "cf_token",
    re: /CLOUDFLARE_API_TOKEN\s*[:=]\s*['"]?[A-Za-z0-9_-]{20,}/,
  },
];

const IGNORE_LINE_RE = /CANARY|invalid|example|placeholder|\[REDACTED/i;

function getFiles(): string[] {
  const args = staged
    ? ["diff", "--cached", "--name-only", "--diff-filter=ACM"]
    : ["ls-files"];
  const raw = execFileSync("git", args, { encoding: "utf8" }).trim();
  return raw ? raw.split("\n").filter(Boolean) : [];
}

function main() {
  const files = getFiles();
  const failures: string[] = [];

  for (const file of files) {
    if (
      file.startsWith(".dev.vars") &&
      file !== ".dev.vars.example"
    ) {
      failures.push(`Forbidden env file tracked/staged: ${file}`);
      continue;
    }
    if (/\.wav$/i.test(file) || /^eval\/reading-/.test(file) || /^knowledge\/raw\//.test(file)) {
      failures.push(`Forbidden sample/raw file tracked/staged: ${file}`);
      continue;
    }
    if (!fs.existsSync(file)) continue;
    const stat = fs.statSync(file);
    if (!stat.isFile()) continue;
    if (stat.size > 5 * 1024 * 1024) {
      failures.push(`File exceeds 5 MB limit (${(stat.size / 1024 / 1024).toFixed(1)} MB): ${file}`);
      continue;
    }
    if (file === ".dev.vars.example" || /\.(png|jpg|jpeg|webp|woff2|ico|pdf)$/i.test(file)) {
      continue;
    }

    const content = fs.readFileSync(file, "utf8");
    const lines = content.split("\n");
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      if (IGNORE_LINE_RE.test(line)) continue;
      for (const pat of SECRET_PATTERNS) {
        if (pat.re.test(line)) {
          failures.push(`Possible ${pat.name} in ${path.normalize(file)}:${idx + 1}`);
        }
      }
    }
  }

  if (failures.length > 0) {
    console.error("SECRET SCAN FAILED:");
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`Secret scan passed (${files.length} ${staged ? "staged" : "tracked"} files).`);
}

main();
