import { spawn } from "node:child_process";
import fs from "node:fs";
import { chromium } from "@playwright/test";
import { installApiMocks } from "../tests/e2e/mocks";

async function waitForServer(url: string, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  fs.mkdirSync("docs/screenshots", { recursive: true });
  const proc = spawn("npx", ["vite", "--config", "vite.e2e.config.ts", "--port", "5199"], {
    stdio: "ignore",
  });

  try {
    await waitForServer("http://localhost:5199/");
    const browser = await chromium.launch();

    // 1. Desktop screenshots
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
    await installApiMocks(page);

    await page.goto("http://localhost:5199/");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "docs/screenshots/home-desktop.png" });

    await page.goto("http://localhost:5199/chat");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles("tests/fixtures/report-clean.png");
    await page.getByRole("button", { name: /Use Enhanced reading/i }).click();
    await page.getByRole("textbox").fill("What does my hemoglobin show?");
    await page.getByRole("textbox").press("Enter");
    await page.getByText(/Hemoglobin is 9\.4/i).waitFor({ state: "visible" });
    await page.screenshot({ path: "docs/screenshots/chat-report.png" });

    await page.getByRole("button", { name: /Page 1 · Partly supports/i }).first().click();
    await page.getByRole("dialog", { name: /Report viewer/i }).waitFor({ state: "visible" });
    await page.screenshot({ path: "docs/screenshots/viewer-highlights.png" });

    await page.goto("http://localhost:5199/dashboard");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "docs/screenshots/dashboard.png" });

    await page.goto("http://localhost:5199/evaluation");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "docs/screenshots/evaluation.png" });
    await ctx.close();

    // 2. Mobile screenshot
    const mCtx = await browser.newContext({ viewport: { width: 412, height: 915 }, reducedMotion: "reduce" });
    const mPage = await mCtx.newPage();
    await mPage.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
    await installApiMocks(mPage);
    await mPage.goto("http://localhost:5199/chat");
    await mPage.waitForLoadState("networkidle");
    await mPage.screenshot({ path: "docs/screenshots/chat-mobile.png" });
    await mCtx.close();

    await browser.close();
    console.log("Generated docs/screenshots/*.png (6 screenshots)");
  } finally {
    proc.kill();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
