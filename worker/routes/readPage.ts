import { Hono } from "hono";
import { INPUT_LIMITS } from "../../shared/constants";
import type { ApiError, ReadPageResponse } from "../../shared/types";
import { UpstreamUnavailableError } from "../services/llm";
import { checkAndCount } from "../services/ratelimit";
import { readPage } from "../services/vision";

export const readPageRoutes = new Hono<{ Bindings: Env }>();

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

readPageRoutes.post("/read-page", async (c) => {
  const t0 = Date.now();
  const form = await c.req.formData().catch(() => null);
  if (!form) {
    const err: ApiError = { ok: false, error: "bad_request", message: "Multipart form required" };
    return c.json(err, 400);
  }

  const file = form.get("image");
  const docLang = typeof form.get("docLang") === "string" ? (form.get("docLang") as string) : undefined;
  if (!(file instanceof File)) {
    const err: ApiError = { ok: false, error: "bad_request", message: "image field is required" };
    return c.json(err, 400);
  }

  if (!ALLOWED_MIMES.has(file.type)) {
    const err: ApiError = {
      ok: false,
      error: "bad_request",
      message: "image must be JPEG, PNG, or WebP",
    };
    return c.json(err, 400);
  }

  if (file.size > INPUT_LIMITS.readImageMaxBytes) {
    const err: ApiError = {
      ok: false,
      error: "too_large",
      message: `Image exceeds ${INPUT_LIMITS.readImageMaxBytes} bytes`,
    };
    return c.json(err, 413);
  }

  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
  const rl = await checkAndCount(envOrFail(c.env), ip, "page", 1);
  if (!rl.ok) {
    const err: ApiError = {
      ok: false,
      error: "rate_limited",
      message: "Daily page reading limit reached",
      retryAfterSec: rl.retryAfterSec,
    };
    return c.json(err, 429);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  try {
    const result = await readPage(c.env, { bytes, mime: file.type, docLang });
    const latencyMs = Date.now() - t0;

    if (c.env.DB) {
      await c.env.DB.prepare(
        `INSERT INTO request_log (ts, lane, reply_lang, outcome, latency_ms, writer_model, fallback_used)
         VALUES (?, 'report', ?, 'read_page', ?, ?, ?)`,
      )
        .bind(
          Math.floor(Date.now() / 1000),
          docLang || "auto",
          latencyMs,
          result.model,
          result.provider === "cloudflare" ? 1 : 0,
        )
        .run()
        .catch(() => {});
    }

    const body: ReadPageResponse = {
      ok: true,
      legibility: result.legibility,
      language: result.language,
      patientSpecies: result.patientSpecies,
      lines: result.lines,
      provider: result.provider,
      model: result.model,
    };
    return c.json(body);
  } catch (err: unknown) {
    if (err instanceof UpstreamUnavailableError) {
      const apiErr: ApiError = {
        ok: false,
        error: "upstream_unavailable",
        message: err.message,
      };
      return c.json(apiErr, 502);
    }
    throw err;
  }
});

function envOrFail(env: Env): Env {
  return env;
}
