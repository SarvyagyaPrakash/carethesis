import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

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
  const proc = spawn("npx", ["vite", "--config", "vite.e2e.config.ts", "--port", "5199"], {
    stdio: "ignore",
  });
  try {
    await waitForServer("http://localhost:5199/");
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto("http://localhost:5199/og", { waitUntil: "networkidle" });
    await page.screenshot({ path: "public/og.png" });
    await browser.close();
    console.log("Generated public/og.png (1200x630)");
  } finally {
    proc.kill();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
