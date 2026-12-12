import { Hono } from "hono";
import { INPUT_LIMITS } from "../../shared/constants";
import type { ApiError, EmbedRequest, EmbedResponse } from "../../shared/types";
import { checkAndCount } from "../services/ratelimit";
import { embedMany } from "../services/vectors";

export const embedRoutes = new Hono<{ Bindings: Env }>();

embedRoutes.post("/embed", async (c) => {
  const body = (await c.req.json().catch(() => null)) as Partial<EmbedRequest> | null;
  if (
    !body ||
    !Array.isArray(body.texts) ||
    body.texts.length === 0 ||
    body.texts.length > INPUT_LIMITS.embedBatchMax
  ) {
    const err: ApiError = {
      ok: false,
      error: "bad_request",
      message: `texts must be 1..${INPUT_LIMITS.embedBatchMax} strings`,
    };
    return c.json(err, 400);
  }

  for (const t of body.texts) {
    if (typeof t !== "string" || t.length > INPUT_LIMITS.embedTextMaxChars) {
      const err: ApiError = {
        ok: false,
        error: "bad_request",
        message: `Each text must be <= ${INPUT_LIMITS.embedTextMaxChars} characters`,
      };
      return c.json(err, 400);
    }
  }

  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
  const rl = await checkAndCount(c.env, ip, "embed", 1);
  if (!rl.ok) {
    const err: ApiError = {
      ok: false,
      error: "rate_limited",
      message: "Daily fair-use limit reached",
      retryAfterSec: rl.retryAfterSec,
    };
    return c.json(err, 429);
  }

  if (!c.env.AI) {
    const err: ApiError = {
      ok: false,
      error: "upstream_unavailable",
      message: "Embedding service is temporarily unavailable",
    };
    return c.json(err, 503);
  }

  try {
    const vectors = await embedMany(c.env, body.texts);
    const res: EmbedResponse = { ok: true, vectors };
    return c.json(res);
  } catch {
    const err: ApiError = {
      ok: false,
      error: "upstream_unavailable",
      message: "Embedding service is temporarily unavailable",
    };
    return c.json(err, 503);
  }
});
