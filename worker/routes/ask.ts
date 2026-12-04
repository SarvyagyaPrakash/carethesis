import { Hono } from "hono";
import { INPUT_LIMITS, LANGUAGES, PASSAGE_ID_REGEX, type LangCode } from "../../shared/constants";
import type { ApiError, AskRequest, HistoryItem, PassageRef } from "../../shared/types";
import { RateLimitedError, runAskPipeline } from "../pipeline/ask";
import {
  UpstreamUnavailableError,
  UserKeyRejectedError,
  type UserKeyProvider,
} from "../services/llm";

export const askRoutes = new Hono<{ Bindings: Env }>();

const VALID_LANGS = new Set<string>(LANGUAGES.map((l) => l.code));
const PASSAGE_ID_RE = PASSAGE_ID_REGEX;

function badRequest(message: string): ApiError {
  return { ok: false, error: "bad_request", message };
}

function tooLarge(message: string): ApiError {
  return { ok: false, error: "too_large", message };
}

askRoutes.post("/ask", async (c) => {
  const body = (await c.req.json().catch(() => null)) as Partial<AskRequest> | null;
  if (!body || typeof body !== "object") {
    return c.json(badRequest("Request body must be JSON"), 400);
  }

  if (typeof body.lang !== "string" || !VALID_LANGS.has(body.lang)) {
    return c.json(badRequest("Invalid or unsupported language"), 400);
  }
  const lang = body.lang as LangCode;

  if (typeof body.question !== "string") {
    return c.json(badRequest("question is required"), 400);
  }
  const question = body.question.trim();
  if (question.length === 0) {
    return c.json(badRequest("question cannot be empty"), 400);
  }
  if (question.length > INPUT_LIMITS.questionMaxChars) {
    return c.json(
      tooLarge(`question exceeds ${INPUT_LIMITS.questionMaxChars} characters`),
      413,
    );
  }

  if (typeof body.hasFile !== "boolean") {
    return c.json(badRequest("hasFile must be a boolean"), 400);
  }

  let passages: PassageRef[] | undefined;
  if (body.hasFile) {
    if (!Array.isArray(body.passages)) {
      return c.json(badRequest("passages array is required when hasFile is true"), 400);
    }
    if (body.passages.length > INPUT_LIMITS.passagesMax) {
      return c.json(
        tooLarge(`passages exceeds maximum of ${INPUT_LIMITS.passagesMax}`),
        413,
      );
    }
    const seenIds = new Set<string>();
    let totalChars = 0;
    for (const p of body.passages) {
      if (
        !p ||
        typeof p.id !== "string" ||
        !PASSAGE_ID_RE.test(p.id) ||
        seenIds.has(p.id) ||
        typeof p.text !== "string"
      ) {
        return c.json(badRequest("Invalid passage item or duplicate id"), 400);
      }
      if (p.text.length > INPUT_LIMITS.passageMaxChars) {
        return c.json(tooLarge("Passage exceeds maximum character length"), 413);
      }
      seenIds.add(p.id);
      totalChars += p.text.length;
    }
    if (totalChars > INPUT_LIMITS.totalPassageChars) {
      return c.json(tooLarge("Total passage text exceeds limit"), 413);
    }
    passages = body.passages;
  } else if (body.passages !== undefined && (!Array.isArray(body.passages) || body.passages.length > 0)) {
    return c.json(badRequest("passages must be absent or empty when hasFile is false"), 400);
  }

  let history: HistoryItem[] | undefined;
  if (body.history !== undefined) {
    if (!Array.isArray(body.history) || body.history.length > INPUT_LIMITS.historyMaxItems) {
      return c.json(
        badRequest(`history must be an array of at most ${INPUT_LIMITS.historyMaxItems} items`),
        400,
      );
    }
    for (const h of body.history) {
      if (
        !h ||
        (h.role !== "user" && h.role !== "assistant") ||
        typeof h.text !== "string" ||
        h.text.length > INPUT_LIMITS.historyItemMaxChars
      ) {
        return c.json(badRequest("Invalid history item or text too long"), 400);
      }
    }
    history = body.history;
  }

  // Optional user-supplied key via headers only
  const providerHeader = c.req.header("X-User-Llm-Provider")?.trim();
  const keyHeader = c.req.header("X-User-Llm-Key")?.trim();
  const modelHeader = c.req.header("X-User-Llm-Model")?.trim();
  let userKey: { provider: UserKeyProvider; key: string; model?: string } | undefined;

  if (keyHeader) {
    if (providerHeader !== "groq" && providerHeader !== "huggingface") {
      return c.json(badRequest("Invalid X-User-Llm-Provider header"), 400);
    }
    userKey = { provider: providerHeader, key: keyHeader, model: modelHeader };
  }

  // Localhost-only debug switches
  const hostname = new URL(c.req.url).hostname;
  const isDiagLocal =
    c.env.ENABLE_DIAGNOSTICS === "true" &&
    (hostname === "localhost" || hostname === "127.0.0.1");
  const forceJudgeFail = isDiagLocal && c.req.header("X-Debug-Force-Judge-Fail") === "1";
  const forceGroqFail = isDiagLocal && c.req.header("X-Debug-Force-Groq-Fail") === "1";

  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";

  try {
    const out = await runAskPipeline(
      c.env,
      ip,
      { question, lang, hasFile: body.hasFile, passages, history },
      { userKey, forceJudgeFail, forceGroqFail },
    );
    return c.json(out.response);
  } catch (err: unknown) {
    if (err instanceof RateLimitedError) {
      const apiErr: ApiError = {
        ok: false,
        error: "rate_limited",
        message: err.message,
        retryAfterSec: err.retryAfterSec,
      };
      return c.json(apiErr, 429);
    }
    if (err instanceof UserKeyRejectedError) {
      const apiErr: ApiError = {
        ok: false,
        error: "user_key_rejected",
        message: err.message,
      };
      return c.json(apiErr, 401);
    }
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
