import type { LangCode, LabelId, NoticeCode } from "./constants";
export type Lane = "quick" | "report";
export type Origin = "cache" | "fresh";
export type Support = "full" | "partial" | "none";
export type AnswerKind = "answer" | "emergency" | "self_harm" | "offtopic" | "insufficient" | "nonhuman";

// Report mode: the browser sends only text + ids (positions stay in the browser).
export interface HistoryItem { role: "user" | "assistant"; text: string }
export interface PassageRef { id: string; text: string; page?: number; fileLabel?: string; ocrConfidence?: number } // id: /^f\d{1,4}$/
export interface SourceRef { id: string; kind: "file" | "library"; title: string; url?: string; excerpt: string; support: Support; page?: number; fileLabel?: string }

// The user's own key travels in headers only: X-User-Llm-Provider (groq|huggingface), X-User-Llm-Key, X-User-Llm-Model.
export interface AskRequest { question: string; lang: LangCode; hasFile: boolean; passages?: PassageRef[]; history?: HistoryItem[] }
export type LineKind = "identity" | "heading" | "row" | "text";
export interface ReadLine { kind: LineKind; text: string; cells?: string[]; box?: [number, number, number, number] } // box = x1,y1,x2,y2 in 0..1000, origin top-left
export interface ReadPageResponse { ok: true; legibility: "good" | "fair" | "poor"; language: string; patientSpecies: "human" | "non-human" | "unknown"; lines: ReadLine[]; provider: "groq" | "cloudflare"; model: string }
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
  shadow: { sampled: number; audited: number; different: number; unclear: number; wrongHitEstimate: number | null };
  languages: { lang: string; cacheEnabled: boolean; threshold: number; reason: string }[];
}
