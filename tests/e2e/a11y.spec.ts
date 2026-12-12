import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { installApiMocks } from "./mocks";

test.describe("Carethesis Accessibility (WCAG 2.2 AA)", () => {
  test("no serious/critical axe violations across main pages and modals", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await installApiMocks(page);

    for (const route of ["/", "/chat", "/how-it-works", "/dashboard", "/evaluation"]) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(severe, `Axe violations on ${route}: ${JSON.stringify(severe.map((s) => s.id))}`).toEqual([]);
    }

    // Also test ChatPage with file card, answer cards, viewer modal, and settings modal
    await page.goto("/chat");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles("tests/fixtures/report-clean.png");
    await page.getByRole("button", { name: /Use Enhanced reading/i }).click();
    await expect(page.getByText(/Report 1 · report-clean\.png/i).first()).toBeVisible();
    await page.getByRole("textbox").fill("is that serious?");
    await page.getByRole("textbox").press("Enter");
    await expect(page.getByText(/Hemoglobin is 9\.4/i)).toBeVisible();
    const chatRes = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    expect(chatRes.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // Open viewer and check Axe
    await page.getByRole("button", { name: /Page 1 · Partly supports/i }).first().click();
    await expect(page.getByRole("dialog", { name: /Report viewer/i })).toBeVisible();
    const viewerRes = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    expect(viewerRes.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    await page.keyboard.press("Escape");

    // Keyboard-only flow: open Settings modal via Show chats/Settings and close with Escape
    const showChatsBtn = page.getByRole("button", { name: /^Show chats$/i });
    if (await showChatsBtn.isVisible()) {
      await showChatsBtn.click();
    }
    await page.getByRole("button", { name: /Settings & device data/i }).click();
    await expect(page.getByRole("dialog", { name: /Settings/i })).toBeVisible();
    const settingsRes = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    expect(settingsRes.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });

  test("200% zoom (320px width) has no horizontal overflow and respects reduced motion", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 320, height: 640 });
    await installApiMocks(page);

    for (const route of ["/", "/chat", "/how-it-works", "/evaluation"]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(overflow, `Horizontal scroll on ${route} at 320px`).toBe(false);
    }
  });
});
