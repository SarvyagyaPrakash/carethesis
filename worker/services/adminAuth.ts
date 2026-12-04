import type { Context, Next } from "hono";
import type { ApiError } from "../../shared/types";

function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export async function requireAdmin(
  c: Context<{ Bindings: Env }>,
  next: Next,
): Promise<Response | void> {
  const expected = c.env.ADMIN_TOKEN;
  const provided = c.req.header("X-Admin-Token") ?? "";
  if (!expected || !provided || !constantTimeEqual(provided, expected)) {
    const body: ApiError = {
      ok: false,
      error: "unauthorized",
      message: "Invalid or missing admin token",
    };
    return c.json(body, 401);
  }
  await next();
}
