import { Hono } from "hono";
import { APP_NAME } from "../../shared/constants";
import type { HealthResponse } from "../../shared/types";

export const healthRoutes = new Hono<{ Bindings: Env }>();

// Reports only boolean presence of bindings and secrets — never secret values.
healthRoutes.get("/health", (c) => {
  const body: HealthResponse = {
    ok: true,
    app: APP_NAME,
    env: c.env.APP_ENV || "unknown",
    time: new Date().toISOString(),
    bindings: {
      ai: Boolean(c.env.AI),
      db: Boolean(c.env.DB),
      kb: Boolean(c.env.VECTORIZE_KB),
      cache: Boolean(c.env.VECTORIZE_CACHE),
    },
    secrets: {
      groq: Boolean(c.env.GROQ_API_KEY),
      hf: Boolean(c.env.HF_TOKEN),
      admin: Boolean(c.env.ADMIN_TOKEN),
    },
  };
  return c.json(body);
});
