import fs from "node:fs";

if (fs.existsSync("docs/RESULTS.json")) {
  fs.mkdirSync("public", { recursive: true });
  fs.copyFileSync("docs/RESULTS.json", "public/results.json");
  console.log("Published docs/RESULTS.json -> public/results.json");
} else {
  console.log("docs/RESULTS.json not found — skipping publish to public/results.json");
}
