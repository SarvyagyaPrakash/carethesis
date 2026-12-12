import { execFileSync } from "node:child_process";
import fs from "node:fs";

const SECRET_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "groq_key", re: /\bgsk_[A-Za-z0-9]{20,}\b/ },
  { name: "hf_token", re: /\bhf_[A-Za-z0-9]{20,}\b/ },
  { name: "private_key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "cf_token", re: /CLOUDFLARE_API_TOKEN\s*[:=]\s*['"]?[A-Za-z0-9_-]{20,}/ },
];

function main() {
  const found: Array<{ name: string; commits: string[] }> = [];

  if (fs.existsSync(".dev.vars")) {
    const raw = fs.readFileSync(".dev.vars", "utf8");
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const varName = trimmed.slice(0, eq).trim();
      if (/^(APP_ENV|ENABLE_DIAGNOSTICS|DAILY_LIMIT_OVERRIDE|DAILY_READ_LIMIT_OVERRIDE)$/.test(varName)) {
        continue;
      }
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (val.length < 8) continue;

      const out = execFileSync("git", ["log", "--all", `-S${val}`, "--oneline"], {
        encoding: "utf8",
      }).trim();
      if (out) {
        found.push({
          name: varName,
          commits: out.split("\n").map((l) => l.split(" ")[0]),
        });
      }
    }
  }

  const diffText = execFileSync("git", ["log", "-p", "--all"], {
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
  let currentCommit = "unknown";
  for (const line of diffText.split("\n")) {
    if (line.startsWith("commit ")) {
      currentCommit = line.slice(7, 15);
      continue;
    }
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    if (/CANARY|invalid|example|placeholder|\[REDACTED/i.test(line)) continue;
    for (const pat of SECRET_PATTERNS) {
      if (pat.re.test(line)) {
        found.push({ name: pat.name, commits: [currentCommit] });
      }
    }
  }

  const remotes = execFileSync("git", ["remote", "-v"], { encoding: "utf8" }).trim();
  const branches = execFileSync("git", ["branch", "-r"], { encoding: "utf8" }).trim();

  console.log("Remotes:\n" + (remotes || "(none)"));
  console.log("Remote branches:\n" + (branches || "(none)"));

  if (found.length > 0) {
    console.error("SECRETS FOUND IN GIT HISTORY:");
    for (const item of found) {
      console.error(`  - ${item.name} in commit(s): ${item.commits.join(", ")}`);
    }
    process.exit(1);
  }
  console.log("History scan clean: 0 secrets found across all commits.");
}

main();
