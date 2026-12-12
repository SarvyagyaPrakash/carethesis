import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ASSETS_DIR = path.resolve("dist/client/assets");
const MAX_INITIAL_JS_GZIP_KB = 180;

if (!fs.existsSync(ASSETS_DIR)) {
  console.error("dist/client/assets not found — run npm run build first.");
  process.exit(1);
}

const files = fs.readdirSync(ASSETS_DIR).sort();
let initialJsGzipKb = 0;

console.log("ASSET                                                        |   RAW KB |  GZIP KB");
console.log("-------------------------------------------------------------+----------+---------");

for (const f of files) {
  const full = path.join(ASSETS_DIR, f);
  const buf = fs.readFileSync(full);
  const gz = zlib.gzipSync(buf);
  const rawKb = buf.length / 1024;
  const gzKb = gz.length / 1024;

  if (f.startsWith("index-") && f.endsWith(".js")) {
    initialJsGzipKb += gzKb;
  }
  if (f.endsWith(".js") || f.endsWith(".css")) {
    console.log(
      `${f.padEnd(60)} | ${rawKb.toFixed(2).padStart(8)} | ${gzKb.toFixed(2).padStart(7)}`,
    );
  }
}

console.log(`\nInitial JS gzip total: ${initialJsGzipKb.toFixed(2)} KB (budget <= ${MAX_INITIAL_JS_GZIP_KB} KB)`);
if (initialJsGzipKb > MAX_INITIAL_JS_GZIP_KB) {
  console.error(`FAIL: Initial JS bundle (${initialJsGzipKb.toFixed(2)} KB) exceeds ${MAX_INITIAL_JS_GZIP_KB} KB gzip budget.`);
  process.exit(1);
}
console.log("Bundle budget check: PASS");
