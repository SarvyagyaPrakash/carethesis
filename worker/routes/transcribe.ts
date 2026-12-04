import { Hono } from "hono";
import { INPUT_LIMITS } from "../../shared/constants";
import type { ApiError, TranscribeResponse } from "../../shared/types";
import { groqTranscribe } from "../services/groq";
import { checkAndCount } from "../services/ratelimit";
import { transcribeCf } from "../services/workersai";

export const transcribeRoutes = new Hono<{ Bindings: Env }>();

transcribeRoutes.post("/transcribe", async (c) => {
  const form = await c.req.formData().catch(() => null);
  if (!form) {
    const err: ApiError = { ok: false, error: "bad_request", message: "Multipart form required" };
    return c.json(err, 400);
  }

  const file = form.get("file");
  const lang = typeof form.get("lang") === "string" ? (form.get("lang") as string) : undefined;
  if (!(file instanceof File)) {
    const err: ApiError = { ok: false, error: "bad_request", message: "file field is required" };
    return c.json(err, 400);
  }

  if (file.size > INPUT_LIMITS.audioMaxBytes) {
    const err: ApiError = {
      ok: false,
      error: "too_large",
      message: `Audio exceeds ${INPUT_LIMITS.audioMaxBytes} bytes`,
    };
    return c.json(err, 413);
  }

  const estSeconds = Math.max(1, Math.min(INPUT_LIMITS.audioMaxSeconds, Math.ceil(file.size / 32_000)));
  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
  const rl = await checkAndCount(c.env, ip, "voice", estSeconds);
  if (!rl.ok) {
    const err: ApiError = {
      ok: false,
      error: "rate_limited",
      message: "Daily voice limit reached",
      retryAfterSec: rl.retryAfterSec,
    };
    return c.json(err, 429);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (c.env.GROQ_API_KEY) {
    try {
      const text = await groqTranscribe({
        apiKey: c.env.GROQ_API_KEY,
        model: c.env.GROQ_WHISPER_MODEL,
        audioBytes: bytes,
        filename: file.name || "audio.wav",
        language: lang,
      });
      const res: TranscribeResponse = { ok: true, text: text.trim(), provider: "groq" };
      return c.json(res);
    } catch {
      // Fall back to Workers AI Whisper
    }
  }

  try {
    const text = await transcribeCf(c.env, bytes, lang);
    const res: TranscribeResponse = { ok: true, text: text.trim(), provider: "cloudflare" };
    return c.json(res);
  } catch {
    const err: ApiError = {
      ok: false,
      error: "upstream_unavailable",
      message: "Speech transcription is currently unavailable",
    };
    return c.json(err, 502);
  }
});
