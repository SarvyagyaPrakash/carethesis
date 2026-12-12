import { describe, expect, it } from "vitest";
import app from "../index";
import { isAllowedOrigin } from "../lib/origin";

describe("security hardening & fuzzing", () => {
  it("validates Origin header for POST /api/* requests", () => {
    expect(isAllowedOrigin(undefined, "https://carethesis.workers.dev/api/ask", "production")).toBe(true);
    expect(
      isAllowedOrigin("https://carethesis.workers.dev", "https://carethesis.workers.dev/api/ask", "production"),
    ).toBe(true);
    expect(
      isAllowedOrigin("https://evil.example.com", "https://carethesis.workers.dev/api/ask", "production"),
    ).toBe(false);
    expect(
      isAllowedOrigin("http://localhost:5199", "http://127.0.0.1:5173/api/ask", "development"),
    ).toBe(true);
    expect(
      isAllowedOrigin("http://localhost:5199", "https://carethesis.workers.dev/api/ask", "production"),
    ).toBe(false);
    expect(isAllowedOrigin("not-a-url", "https://carethesis.workers.dev/api/ask", "production")).toBe(
      false,
    );
  });

  it("sets strict security headers on /api/* and blocks cross-origin POSTs with 403", async () => {
    const healthRes = await app.request("/api/health", {}, { APP_ENV: "production" } as Env);
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get("Content-Security-Policy")).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
    expect(healthRes.headers.get("Cache-Control")).toBe("no-store");
    expect(healthRes.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const crossRes = await app.request(
      "/api/ask",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://attacker.example",
        },
        body: JSON.stringify({ question: "hi", lang: "en", hasFile: false }),
      },
      { APP_ENV: "production" } as Env,
    );
    expect(crossRes.status).toBe(403);
  });

  it("handles malformed JSON, prototype pollution keys, and oversized payloads without 500s", async () => {
    const env = { APP_ENV: "production" } as Env;

    const badJson = await app.request(
      "/api/ask",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad json" },
      env,
    );
    expect(badJson.status).toBe(400);

    const wrongCt = await app.request(
      "/api/read-page",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      env,
    );
    expect(wrongCt.status).toBe(400);

    const protoBody =
      '{"__proto__":{"admin":true},"constructor":{"prototype":{}},"question":"What is fever?","lang":"en","hasFile":true,"passages":[{"id":"bad_id","text":"hi"}]}';
    const badId = await app.request(
      "/api/ask",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: protoBody },
      env,
    );
    expect(badId.status).toBe(400);

    const cjk600 = "发烧".repeat(300);
    const overCjk = await app.request(
      "/api/ask",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: cjk600 + "extra", lang: "zh", hasFile: false }),
      },
      env,
    );
    expect(overCjk.status).toBe(413);

    const bidi = await app.request(
      "/api/embed",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: ["\u202E\u200B'; DROP TABLE cache_entries;-- 🩺"] }),
      },
      env,
    );
    expect(bidi.status).not.toBe(500);

    const badTranscribe = await app.request(
      "/api/transcribe",
      { method: "POST", headers: { "Content-Type": "text/plain" }, body: "raw" },
      env,
    );
    expect(badTranscribe.status).toBe(400);
  });

  it("locks out visitor after 10 failed admin auth attempts (429)", async () => {
    let fails = 0;
    const mockDb = {
      prepare(sql: string) {
        return {
          bind() {
            return this;
          },
          async first() {
            return sql.includes("SELECT admin_fails") ? { admin_fails: fails } : null;
          },
          async run() {
            if (sql.includes("admin_fails")) fails++;
            return { success: true };
          },
        };
      },
    };
    const env = { APP_ENV: "production", ADMIN_TOKEN: "secret-tok", DB: mockDb } as unknown as Env;

    for (let i = 0; i < 9; i++) {
      const r = await app.request(
        "/api/admin/settings",
        { method: "GET", headers: { "X-Admin-Token": "wrong", "CF-Connecting-IP": "1.2.3.4" } },
        env,
      );
      expect(r.status).toBe(401);
    }

    // 10th failure triggers 429 lockout
    const tenth = await app.request(
      "/api/admin/settings",
      { method: "GET", headers: { "X-Admin-Token": "wrong", "CF-Connecting-IP": "1.2.3.4" } },
      env,
    );
    expect(tenth.status).toBe(429);

    // Even valid token is blocked once locked out for the day
    const eleventh = await app.request(
      "/api/admin/settings",
      { method: "GET", headers: { "X-Admin-Token": "secret-tok", "CF-Connecting-IP": "1.2.3.4" } },
      env,
    );
    expect(eleventh.status).toBe(429);
  });
});
