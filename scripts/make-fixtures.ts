import fs from "node:fs";
import { chromium } from "@playwright/test";

async function main() {
  fs.mkdirSync("tests/fixtures", { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 1000 } });

  const cleanHtml = `<!doctype html><html><body style="font-family:Arial,sans-serif;padding:40px;background:#fff;color:#111">
    <h2>SYNTHETIC LAB REPORT (FAKE FIXTURE)</h2>
    <p>Patient Name: Alex Doe | Age: 32 | Sex: F</p>
    <table border="1" cellpadding="8" cellspacing="0" style="width:100%;border-collapse:collapse;margin-top:20px">
      <tr><th>Test</th><th>Result</th><th>Unit</th><th>Range</th><th>Flag</th></tr>
      <tr><td>Hemoglobin</td><td>9.4</td><td>g/dL</td><td>12.0-15.5</td><td>L</td></tr>
      <tr><td>Fasting Glucose</td><td>92</td><td>mg/dL</td><td>70-99</td><td>N</td></tr>
    </table>
  </body></html>`;

  await page.setContent(cleanHtml);
  await page.screenshot({ path: "tests/fixtures/report-clean.png" });

  const tiltedHtml = `<!doctype html><html><body style="font-family:Arial,sans-serif;padding:40px;background:#fff;color:#111;transform:rotate(-2.5deg)">
    <h2>SYNTHETIC VET LAB REPORT (FAKE FIXTURE)</h2>
    <p>Patient: Bella (Species: Feline) | Owner: Alex Doe</p>
    <table border="1" cellpadding="8" cellspacing="0" style="width:100%;border-collapse:collapse;margin-top:20px">
      <tr><th>Test</th><th>Result</th><th>Unit</th><th>Range</th></tr>
      <tr><td>Creatinine</td><td>1.8</td><td>mg/dL</td><td>0.8-2.4</td></tr>
    </table>
  </body></html>`;

  await page.setContent(tiltedHtml);
  await page.screenshot({ path: "tests/fixtures/report-tilted.png" });

  await browser.close();
  console.log("Generated synthetic test fixtures in tests/fixtures/");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
