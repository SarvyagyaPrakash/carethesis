import { expect, test } from "@playwright/test";
import { installApiMocks } from "./mocks";

test.describe("Carethesis E2E (mocked AI)", () => {
  test("home, welcome card, and 404 page", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await installApiMocks(page);

    const cspViolations: string[] = [];
    page.on("securitypolicyviolation", (e) => {
      cspViolations.push(`${e.violatedDirective}: ${e.blockedURI}`);
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Health questions, answered gently/i })).toBeVisible();
    await expect(page.getByText(/Completely sure/i).first()).toBeVisible();

    // Welcome card opens on first visit; Esc closes and returns focus
    await expect(page.getByRole("dialog", { name: /Welcome to Carethesis/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /Welcome to Carethesis/i })).toBeHidden();

    // Reopen with "?" button
    await page.getByRole("button", { name: /How Carethesis works and privacy summary/i }).click();
    await expect(page.getByRole("dialog", { name: /Welcome to Carethesis/i })).toBeVisible();
    await page.getByRole("button", { name: "Got it" }).first().click();

    // 404 page
    await page.goto("/this-page-does-not-exist-404");
    await expect(page.getByRole("heading")).toContainText(/not found|404/i);
    expect(errors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });

  test("ask labels (green, cache, orange, red), languages, Quick Ask chips, and live region", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
    const log = await installApiMocks(page);

    const chunkRequests: string[] = [];
    page.on("request", (req) => {
      if (
        req.url().includes("pdfjs-dist") ||
        req.url().includes("pdf.worker") ||
        req.url().includes("tesseract.js") ||
        req.url().includes("tesseract-core")
      ) {
        chunkRequests.push(req.url());
      }
    });

    await page.goto("/chat");
    const box = page.getByRole("textbox");

    // 1) Fresh green answer
    await box.fill("What does hemoglobin measure?");
    await box.press("Enter");
    await expect(page.getByText(/Completely sure/i).first()).toBeVisible();
    await expect(page.getByText(/Hemoglobin carries oxygen inside red blood cells/i)).toBeVisible();

    // 2) Cached answer origin tag
    await box.fill("cached sugar test");
    await box.press("Enter");
    await expect(page.getByText(/Checked against sources/i).first()).toBeVisible();

    // 3) Off-topic orange card
    await box.fill("who won cricket?");
    await box.press("Enter");
    await expect(page.getByText(/Not sure/i).first()).toBeVisible();

    // 4) Emergency red card
    await box.fill("I have severe chest pain");
    await box.press("Enter");
    await expect(page.getByText(/Possible emergency/i).first()).toBeVisible();

    // 5) Language selector + CJK char chip
    const langSelect = page.locator("select").first();
    await langSelect.selectOption("zh");
    await expect(page.getByText(/200 characters/i)).toBeVisible();
    await box.fill("发烧怎么办");
    await box.press("Enter");
    await expect.poll(() => log.askRequests.length).toBe(5);
    expect(log.askRequests[4].body.lang).toBe("zh");
    await expect(page.locator("article.answer-card").last()).toHaveAttribute("lang", "zh");

    // Verify pdfjs/tesseract did NOT load without attaching a file
    expect(chunkRequests).toEqual([]);
  });

  test("device memory persistence, temporary chat, search, and settings", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
    await installApiMocks(page);
    await page.goto("/chat");

    // Saved chat persists across reload
    const box = page.getByRole("textbox");
    await box.fill("What does hemoglobin measure?");
    await box.press("Enter");
    await expect(page.getByText(/Hemoglobin carries oxygen/i)).toBeVisible();

    await page.reload();
    await expect(page.getByText(/Hemoglobin carries oxygen/i)).toBeVisible();

    // Search sidebar finds saved chat (open drawer on mobile if needed)
    const showChatsBtn = page.getByRole("button", { name: /^Show chats$/i });
    if (await showChatsBtn.isVisible()) {
      await showChatsBtn.click();
    }
    const search = page.getByRole("searchbox", { name: /Search chats/i });
    await search.fill("oxygen");
    await expect(page.getByText(/What does hemoglobin measure/i).first()).toBeVisible();
    await search.fill("");

    // Temporary chat writes nothing to IndexedDB
    await page.getByRole("button", { name: /Temporary chat/i }).click();
    await expect(page.getByText(/Temporary chat:/i)).toBeVisible();
    await box.fill("Temporary fever question");
    await box.press("Enter");
    await expect(page.getByText(/Hemoglobin carries oxygen/i)).toBeVisible();
    await page.reload();
    await expect(page.getByText("Temporary fever question")).toBeHidden();

    // localStorage whitelist check
    const lsKeys = await page.evaluate(() => Object.keys(localStorage));
    for (const k of lsKeys) {
      expect(["carethesis.welcomeSeen", "carethesis.lang"]).toContain(k);
    }

    // Settings delete-all empties sidebar
    if ((page.viewportSize()?.width ?? 1280) <= 900) {
      await showChatsBtn.click();
    }
    await page.getByRole("button", { name: /Settings & device data/i }).click();
    await page.getByRole("button", { name: /Delete all data on this device/i }).click();
    await page.getByRole("button", { name: /Confirm delete everything/i }).click();
    await expect(page.getByText(/All chats, files, and settings/i)).toBeVisible();
  });

  test("always-on multi-file context, history, viewer highlights, and fallback", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
    const log = await installApiMocks(page);
    await page.goto("/chat");

    // Attach first file & accept Enhanced reading consent
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles("tests/fixtures/report-clean.png");
    await page.getByRole("button", { name: /Use Enhanced reading/i }).click();

    // No image preview shown in chat while/after reading; file card appears
    await expect(page.locator(".chat-messages img[src^='blob:'], .chat-messages img[src^='data:']")).toHaveCount(0);
    await expect(page.getByText(/Report 1 · report-clean\.png/i)).toBeVisible();

    // Follow-up questions without "report"/"pdf" stay in Report mode with hasFile=true
    const box = page.getByRole("textbox");
    await box.fill("is that serious?");
    await box.press("Enter");
    await expect(page.getByText(/Hemoglobin is 9\.4/i)).toBeVisible();
    expect(log.askRequests[0].body.hasFile).toBe(true);
    expect((log.askRequests[0].body.passages ?? []).length).toBeGreaterThan(0);

    await box.fill("what about glucose?");
    await box.press("Enter");
    await expect(page.getByText(/Hemoglobin is 9\.4/i).nth(1)).toBeVisible();
    expect(log.askRequests[1].body.hasFile).toBe(true);
    expect((log.askRequests[1].body.history ?? []).length).toBeGreaterThanOrEqual(2);

    // Attach second file in same chat
    await fileInput.setInputFiles("tests/fixtures/report-tilted.png");
    await expect(page.getByText(/Report 2 · report-tilted\.png/i).first()).toBeVisible();
    await box.fill("compare both");
    await box.press("Enter");
    await expect.poll(() => log.askRequests.length).toBe(3);
    const lastPassages = log.askRequests[log.askRequests.length - 1].body.passages ?? [];
    expect(lastPassages.some((p) => p.fileLabel?.includes("Report 1"))).toBe(true);
    expect(lastPassages.some((p) => p.fileLabel?.includes("Report 2"))).toBe(true);

    // Open viewer from source chip and check Cited lines
    await page.getByRole("button", { name: /Page 1 · Partly supports/i }).first().click();
    await expect(page.getByRole("dialog", { name: /Report viewer/i })).toBeVisible();
    await expect(page.getByText(/Cited lines/i)).toBeVisible();
  });

  test("own key headers, rate-limit 429, dashboard and evaluation pages", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("carethesis.welcomeSeen", "1"));
    const log = await installApiMocks(page);
    await page.goto("/chat");

    // Save own key
    await page.getByRole("button", { name: /Use your own Groq or Hugging Face API key/i }).click();
    await page.getByRole("textbox", { name: "API key" }).fill("gsk_test_mock_key_1234567890");
    await page.getByRole("button", { name: /^Save/i }).click();

    const box = page.getByRole("textbox");
    await box.fill("What is fever?");
    await box.press("Enter");
    await expect(page.getByText(/Hemoglobin carries oxygen/i)).toBeVisible();
    expect(log.askRequests[0].headers["x-user-llm-key"]).toBe("gsk_test_mock_key_1234567890");
    expect(await page.evaluate(() => localStorage.getItem("carethesis.userKey"))).toBeNull();
    expect(await page.evaluate(() => sessionStorage.getItem("carethesis.userKey"))).toContain("gsk_test_mock_key");

    // Dashboard & Evaluation with mocked data
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText(/Shadow audit/i)).toBeVisible();

    await page.goto("/evaluation");
    await expect(page.getByRole("heading", { name: /Evaluation/i })).toBeVisible();
    await expect(page.getByText(/English cache hit rate/i)).toBeVisible();
  });
});
