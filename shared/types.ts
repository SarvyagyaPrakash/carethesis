import type { LangCode, LabelId } from "./constants";

export type Lane = "quick" | "report";
export type Origin = "cache" | "fresh";
export type Support = "full" | "partial" | "none";

export interface Box { x: number; y: number; w: number; h: number } // pixels on the rendered page image
export interface PassageRef { id: string; text: string; page?: number; boxes?: Box[] } // sent from the browser in Report mode
export interface SourceRef { id: string; title: string; url?: string; excerpt: string; support: Support; page?: number; boxes?: Box[] }

// The user's own key travels in headers (X-User-Llm-Provider, X-User-Llm-Key), never in the JSON body.
export interface AskRequest { question: string; lang: LangCode; lane: Lane; passages?: PassageRef[] }
export interface AskResponse {
  ok: boolean;
  answer: string;                 // already includes the doctor line (or the emergency text)
  label: LabelId;
  origin: Origin | null;          // null for emergency/refusal
  similarity?: number;            // only on cache hits
  sources: SourceRef[];
  notices: string[];              // plain-language notes, e.g. "Couldn't be double-checked right now"
  judge: "ok" | "skipped" | "failed";
  usedUserKey: boolean;
  usedBackupModel: boolean;
  latencyMs: number;
}
export interface HealthResponse {
  ok: boolean; app: string; env: string; time: string;
  bindings: { ai: boolean; db: boolean; kb: boolean; cache: boolean };
  secrets: { groq: boolean; hf: boolean; admin: boolean };
}
