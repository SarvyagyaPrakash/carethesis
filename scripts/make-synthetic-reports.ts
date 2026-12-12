import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const OUT_DIR = path.resolve("eval/reading-synthetic");

// Seeded deterministic PRNG (Mulberry32) so anyone can regenerate identical synthetic reports.
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SynthTestRow {
  name: string;
  value: string;
  unit: string;
  range: string;
  flag: string;
}

interface SynthReportMeta {
  id: string;
  file: string;
  level: "clean" | "mild" | "hard";
  template: number;
  identity: string[];
  tests: SynthTestRow[];
}

const TEST_POOL = [
  { name: "Hemoglobin", unit: "g/dL", range: "13.0-17.0", lo: 9.5, hi: 18.2 },
  { name: "WBC Count", unit: "/uL", range: "4000-11000", lo: 3200, hi: 16500, int: true },
  { name: "Platelets", unit: "K/uL", range: "150-450", lo: 120, hi: 490, int: true },
  { name: "Fasting Glucose", unit: "mg/dL", range: "70-99", lo: 65, hi: 165, int: true },
  { name: "HbA1c", unit: "%", range: "4.0-5.6", lo: 4.5, hi: 8.4 },
  { name: "Creatinine", unit: "mg/dL", range: "0.7-1.3", lo: 0.6, hi: 2.1 },
  { name: "SGOT (AST)", unit: "IU/L", range: "5-40", lo: 15, hi: 185, int: true },
  { name: "SGPT (ALT)", unit: "IU/L", range: "7-45", lo: 14, hi: 210, int: true },
  { name: "Total Bilirubin", unit: "mg/dL", range: "0.2-1.2", lo: 0.3, hi: 2.8 },
  { name: "TSH", unit: "mIU/L", range: "0.4-4.0", lo: 0.2, hi: 7.5 },
  { name: "Total Cholesterol", unit: "mg/dL", range: "120-200", lo: 135, hi: 260, int: true },
  { name: "LDL Cholesterol", unit: "mg/dL", range: "0-100", lo: 55, hi: 175, int: true },
  { name: "HDL Cholesterol", unit: "mg/dL", range: "40-80", lo: 32, hi: 78, int: true },
  { name: "Triglycerides", unit: "mg/dL", range: "0-150", lo: 75, hi: 245, int: true },
  { name: "Serum Sodium", unit: "mEq/L", range: "136-145", lo: 132, hi: 148, int: true },
  { name: "Serum Potassium", unit: "mEq/L", range: "3.5-5.1", lo: 3.1, hi: 5.5 },
  { name: "Vitamin D", unit: "ng/mL", range: "30-100", lo: 14, hi: 85, int: true },
  { name: "CRP", unit: "mg/L", range: "0.0-6.0", lo: 1.0, hi: 24.0 },
];

const FAKE_NAMES = ["Jordan Rivera", "Samira Patel", "Liam Chen", "Nadia Kowalski", "Devon Brooks"];

async function main() {
  const seed = Number(process.argv.includes("--seed") ? process.argv[process.argv.indexOf("--seed") + 1] : 42026);
  const rand = mulberry32(seed);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 1350 } });
  const levels: Array<"clean" | "mild" | "hard"> = ["clean", "mild", "hard"];
  const manifest: SynthReportMeta[] = [];

  for (const level of levels) {
    for (let i = 1; i <= 10; i++) {
      const id = `${level}-${String(i).padStart(2, "0")}`;
      const template = (i % 3) + 1;
      const count = 12 + Math.floor(rand() * 5); // 12-16 tests
      const chosen = [...TEST_POOL].sort(() => rand() - 0.5).slice(0, count);
      const tests: SynthTestRow[] = chosen.map((t) => {
        const rawVal = t.lo + rand() * (t.hi - t.lo);
        const value = t.int ? String(Math.round(rawVal)) : rawVal.toFixed(1);
        const [minR, maxR] = t.range.split("-").map(Number);
        const num = Number(value);
        const flag = num > maxR ? "H" : num < minR ? "L" : "N";
        return { name: t.name, value, unit: t.unit, range: t.range, flag };
      });

      const fakeName = FAKE_NAMES[i % FAKE_NAMES.length];
      const fakeMrn = `MRN-${100000 + Math.floor(rand() * 899999)}`;
      const fakePhone = `555-${100 + Math.floor(rand() * 899)}-${1000 + Math.floor(rand() * 8999)}`;

      const tilt = level === "clean" ? 0 : level === "mild" ? (rand() > 0.5 ? 2.6 : -2.6) : (rand() > 0.5 ? 6.5 : -6.5);
      const blur = level === "clean" ? 0 : level === "mild" ? 0.5 : 1.0;
      const bgStyle =
        level === "hard"
          ? "linear-gradient(135deg, #eae8e1 0%, #ffffff 55%, #dcd8cf 100%)"
          : "#ffffff";

      const headerBlock =
        template === 3
          ? `<div style="background:#1A5FB4;color:#fff;padding:16px 20px;border-radius:8px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center">
              <div><strong style="font-size:22px">SYNTHETIC DIAGNOSTICS LAB</strong><div>Quality Control Fixture</div></div>
              <div style="width:44px;height:44px;border-radius:50%;background:#fff;color:#1A5FB4;display:flex;align-items:center;justify-content:center;font-weight:bold">SD</div>
            </div>`
          : `<h2>SYNTHETIC DIAGNOSTICS LABORATORY</h2><hr/>`;

      const bodyHtml =
        template === 2
          ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
              ${tests
                .map(
                  (t) =>
                    `<div style="border-bottom:1px solid #ccc;padding:6px 4px"><strong>${t.name}</strong>: ${t.value} ${t.unit} (${t.range}) [${t.flag}]</div>`,
                )
                .join("")}
            </div>`
          : `<table border="1" cellpadding="7" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:15px">
              <thead><tr style="background:#f3f4f6"><th>Test Name</th><th>Result</th><th>Unit</th><th>Ref Range</th><th>Flag</th></tr></thead>
              <tbody>
                ${tests
                  .map(
                    (t) =>
                      `<tr><td>${t.name}</td><td>${t.value}</td><td>${t.unit}</td><td>${t.range}</td><td>${t.flag}</td></tr>`,
                  )
                  .join("")}
              </tbody>
            </table>`;

      const html = `<!doctype html><html><body style="margin:0;padding:36px;background:${bgStyle};font-family:Arial,sans-serif;color:#111">
        <div style="transform:rotate(${tilt}deg);filter:blur(${blur}px);padding:24px;background:#fff;border:1px solid #ddd">
          ${headerBlock}
          <p style="font-size:14px">Patient Name: ${fakeName} | MRN: ${fakeMrn} | Phone: ${fakePhone}</p>
          <p style="font-size:14px">Age: 34 | Sex: Female</p>
          ${bodyHtml}
        </div>
      </body></html>`;

      await page.setContent(html);
      const outFile = `${id}.png`;
      await page.screenshot({ path: path.join(OUT_DIR, outFile) });
      manifest.push({
        id,
        file: outFile,
        level,
        template,
        identity: [fakeName, fakeMrn, fakePhone],
        tests,
      });
    }
  }

  await browser.close();
  fs.writeFileSync(
    path.join(OUT_DIR, "ground-truth.json"),
    JSON.stringify({ seed, fixture: true, reports: manifest }, null, 2),
  );
  console.log(`Generated ${manifest.length} synthetic reports (seed=${seed}) in eval/reading-synthetic/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
