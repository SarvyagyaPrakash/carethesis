import type { Context, Next } from "hono";
import type { ApiError } from "../../shared/types";
import { getVisitorHash, utcDayString } from "../lib/visitor";

export const ADMIN_MAX_FAILS_PER_DAY = 10;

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
  const db = c.env.DB;
  const day = utcDayString();
  const visitorHash = db ? await getVisitorHash(c.req.raw, c.env, day) : null;

  if (db && visitorHash) {
    try {
      const row = await db
        .prepare("SELECT admin_fails FROM usage_daily WHERE day = ? AND visitor_hash = ?")
        .bind(day, visitorHash)
        .first<{ admin_fails: number }>();
      if ((row?.admin_fails ?? 0) >= ADMIN_MAX_FAILS_PER_DAY) {
        const body: ApiError = {
          ok: false,
          error: "rate_limited",
          message: "Too many failed admin attempts today",
        };
        return c.json(body, 429);
      }
    } catch {
      // Fall through to token check if DB query fails.
    }
  }

  const expected = c.env.ADMIN_TOKEN;
  const provided = c.req.header("X-Admin-Token") ?? "";
  if (!expected || !provided || !constantTimeEqual(provided, expected)) {
    let lockedOut = false;
    if (db && visitorHash) {
      try {
        await db
          .prepare(
            `INSERT INTO usage_daily (day, visitor_hash, admin_fails)
             VALUES (?, ?, 1)
             ON CONFLICT(day, visitor_hash) DO UPDATE SET admin_fails = admin_fails + 1`,
          )
          .bind(day, visitorHash)
          .run();
        const updated = await db
          .prepare("SELECT admin_fails FROM usage_daily WHERE day = ? AND visitor_hash = ?")
          .bind(day, visitorHash)
          .first<{ admin_fails: number }>();
        lockedOut = (updated?.admin_fails ?? 0) >= ADMIN_MAX_FAILS_PER_DAY;
      } catch {
        // Ignore DB error on counter increment.
      }
    }
    const body: ApiError = lockedOut
      ? {
          ok: false,
          error: "rate_limited",
          message: "Too many failed admin attempts today",
        }
      : {
          ok: false,
          error: "unauthorized",
          message: "Invalid or missing admin token",
        };
    return c.json(body, lockedOut ? 429 : 401);
  }
  await next();
}
