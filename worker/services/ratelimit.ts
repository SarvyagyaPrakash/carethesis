import {
  DAILY_QUESTIONS_PER_VISITOR,
  DAILY_VOICE_SECONDS_PER_VISITOR,
  READ_LIMITS,
} from "../../shared/constants";
import { visitorHash } from "../lib/visitor";

export type RateLimitKind = "ask" | "embed" | "voice" | "page";

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

function secondsUntilUtcMidnight(): number {
  const now = new Date();
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
  );
  return Math.max(1, Math.ceil((nextMidnight - now.getTime()) / 1000));
}

function getDailyQuestionLimit(env: Env): number {
  const override = Number(env.DAILY_LIMIT_OVERRIDE);
  if (env.APP_ENV === "development" && Number.isFinite(override) && override > 0) {
    return override;
  }
  return DAILY_QUESTIONS_PER_VISITOR;
}

function getDailyReadLimit(env: Env): number {
  const override = Number(env.DAILY_READ_LIMIT_OVERRIDE);
  if (env.APP_ENV === "development" && Number.isFinite(override) && override > 0) {
    return override;
  }
  return READ_LIMITS.dailyReadPagesPerVisitor;
}

// Tracks daily fair-use quotas in D1 using a rotating daily HMAC of the visitor IP.
export async function checkAndCount(
  env: Env,
  ip: string,
  kind: RateLimitKind,
  amount = 1,
): Promise<RateLimitResult> {
  const retryAfterSec = secondsUntilUtcMidnight();
  if (!env.DB) {
    return { ok: true, remaining: 1, retryAfterSec };
  }

  const day = new Date().toISOString().slice(0, 10);
  const vHash = await visitorHash(ip, env.ADMIN_TOKEN || "carethesis", day);

  const row = await env.DB.prepare(
    "SELECT questions, voice_seconds, pages FROM usage_daily WHERE day = ? AND visitor_hash = ?",
  )
    .bind(day, vHash)
    .first<{ questions: number; voice_seconds: number; pages: number }>();

  const currentQuestions = row?.questions ?? 0;
  const currentVoice = row?.voice_seconds ?? 0;
  const currentPages = row?.pages ?? 0;

  if (kind === "page") {
    const limit = getDailyReadLimit(env);
    if (currentPages + amount > limit) {
      return { ok: false, remaining: Math.max(0, limit - currentPages), retryAfterSec };
    }
    await env.DB.prepare(
      `INSERT INTO usage_daily (day, visitor_hash, questions, voice_seconds, pages)
       VALUES (?, ?, 0, 0, ?)
       ON CONFLICT(day, visitor_hash) DO UPDATE SET pages = pages + ?`,
    )
      .bind(day, vHash, amount, amount)
      .run();
    return { ok: true, remaining: Math.max(0, limit - (currentPages + amount)), retryAfterSec };
  }

  if (kind === "voice") {
    const limit = DAILY_VOICE_SECONDS_PER_VISITOR;
    if (currentVoice + amount > limit) {
      return { ok: false, remaining: Math.max(0, limit - currentVoice), retryAfterSec };
    }
    await env.DB.prepare(
      `INSERT INTO usage_daily (day, visitor_hash, questions, voice_seconds)
       VALUES (?, ?, 0, ?)
       ON CONFLICT(day, visitor_hash) DO UPDATE SET voice_seconds = voice_seconds + ?`,
    )
      .bind(day, vHash, amount, amount)
      .run();
    return { ok: true, remaining: Math.max(0, limit - (currentVoice + amount)), retryAfterSec };
  }

  const qAmount = kind === "embed" ? 0.1 * amount : amount;
  const qLimit = getDailyQuestionLimit(env);
  if (currentQuestions + qAmount > qLimit + 1e-9) {
    return {
      ok: false,
      remaining: Math.max(0, Math.floor(qLimit - currentQuestions)),
      retryAfterSec,
    };
  }

  await env.DB.prepare(
    `INSERT INTO usage_daily (day, visitor_hash, questions, voice_seconds)
     VALUES (?, ?, ?, 0)
     ON CONFLICT(day, visitor_hash) DO UPDATE SET questions = questions + ?`,
  )
    .bind(day, vHash, qAmount, qAmount)
    .run();

  return {
    ok: true,
    remaining: Math.max(0, Math.floor(qLimit - (currentQuestions + qAmount))),
    retryAfterSec,
  };
}
