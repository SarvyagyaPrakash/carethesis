import type { LangCode, LabelId, NoticeCode } from "./constants";
export type Lane = "quick" | "report";
export type Origin = "cache" | "fresh";
export type Support = "full" | "partial" | "none";
export type AnswerKind = "answer" | "emergency" | "self_harm" | "offtopic" | "insufficient";

// Report mode: the browser sends only text + ids (positions stay in the browser).
export interface PassageRef { id: string; text: string; page?: number; ocrConfidence?: number } // id: /^f\d{1,3}$/
export interface SourceRef { id: string; kind: "file" | "library"; title: string; url?: string; excerpt: string; support: Support; page?: number }

// The user's own key travels in headers only: X-User-Llm-Provider (groq|huggingface), X-User-Llm-Key, X-User-Llm-Model.
export interface AskRequest { question: string; lang: LangCode; hasFile: boolean; passages?: PassageRef[] }
export interface AskResponse {
  ok: true; kind: AnswerKind; lane: Lane;
  answer: string;          // body text only
  doctorLine: string;      // reply-language doctor line ("" unless kind = answer)
  emergencyNote?: string;  // set when a red-flag word appeared in an informational question
  label: LabelId; origin: Origin | null; similarity?: number;
  sources: SourceRef[]; notices: NoticeCode[];
  judge: "ok" | "skipped" | "failed";
  usedUserKey: boolean; usedBackupModel: boolean; latencyMs: number;
}
export interface ApiError { ok: false; error: "bad_request" | "rate_limited" | "unauthorized" | "too_large" | "user_key_rejected" | "upstream_unavailable" | "internal_error"; message: string; retryAfterSec?: number }
export interface EmbedRequest { texts: string[] }
export interface EmbedResponse { ok: true; vectors: number[][] }
export interface TranscribeResponse { ok: true; text: string; provider: "groq" | "cloudflare" }
export interface HealthResponse { ok: boolean; app: string; env: string; time: string; bindings: { ai: boolean; db: boolean; kb: boolean; cache: boolean }; secrets: { groq: boolean; hf: boolean; admin: boolean } }
export interface SweepPoint { threshold: number; hits: number; wrongHits: number; trapHits: number; probeCount: number; hitRate: number | null; wrongHitRate: number | null }
export interface EvalSummary { runId: string; ts: number; judgeModel: string; lang: string | null; pairCount: number; catchRate: number | null; falseAlarmRate: number | null; unclearRate: number | null; agreement: number | null; kappa: number | null }
export interface StatsResponse {
  ok: true; windowDays: number;
  requests: { total: number; quick: number; report: number; cacheHits: number; fresh: number; emergencies: number; offtopic: number; errors: number };
  hitRate: number | null; labelCounts: Record<LabelId, number>;
  avgCacheMs: number | null; avgFreshMs: number | null; estSavedTokens: number;
  fallbackRate: number | null; judgeFailRate: number | null;
  cache: { size: number; flagged: number; audited: number; auditFailed: number; threshold: number };
  latestBenchmark: { runId: string; ts: number; sweep: SweepPoint[]; chosenThreshold: number; avgCacheMs: number | null; avgFreshMs: number | null } | null;
  latestEval: EvalSummary | null; evalByLang: EvalSummary[];
  judgeVsHuman: { n: number; agreement: number | null; kappa: number | null };
}
