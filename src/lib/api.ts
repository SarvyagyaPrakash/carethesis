import type {
  ApiError,
  AskRequest,
  AskResponse,
  EmbedResponse,
  HealthResponse,
  StatsResponse,
  TranscribeResponse,
} from "../../shared/types";
import { getAdminToken, getUserKey } from "./storage";

export class ClientApiError extends Error {
  readonly code: ApiError["error"] | "network_error";
  readonly status: number;
  readonly retryAfterSec?: number;

  constructor(
    message: string,
    code: ApiError["error"] | "network_error",
    status: number,
    retryAfterSec?: number,
  ) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

async function parseResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as (T & Partial<ApiError>) | null;
  if (!res.ok || !data || (data as Partial<ApiError>).ok === false) {
    const errCode = (data as Partial<ApiError> | null)?.error ?? "internal_error";
    const msg = (data as Partial<ApiError> | null)?.message ?? `Request failed (${res.status})`;
    const retryAfterSec = (data as Partial<ApiError> | null)?.retryAfterSec;
    throw new ClientApiError(msg, errCode, res.status, retryAfterSec);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health", { cache: "no-store" });
  return parseResponse<HealthResponse>(res);
}

export async function askApi(req: AskRequest): Promise<AskResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const userKey = getUserKey();
  if (userKey) {
    headers["X-User-Llm-Provider"] = userKey.provider;
    headers["X-User-Llm-Key"] = userKey.key;
    headers["X-User-Llm-Model"] = userKey.model;
  }

  const res = await fetch("/api/ask", {
    method: "POST",
    headers,
    body: JSON.stringify(req),
  });
  return parseResponse<AskResponse>(res);
}

export async function embedApi(texts: string[]): Promise<number[][]> {
  const res = await fetch("/api/embed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts }),
  });
  const data = await parseResponse<EmbedResponse>(res);
  return data.vectors;
}

export async function transcribeApi(blob: Blob, lang?: string): Promise<TranscribeResponse> {
  const form = new FormData();
  form.append("file", blob, "recording.wav");
  if (lang) form.append("lang", lang);
  const res = await fetch("/api/transcribe", { method: "POST", body: form });
  return parseResponse<TranscribeResponse>(res);
}

export async function fetchStats(days = 30): Promise<StatsResponse> {
  const res = await fetch(`/api/stats?days=${days}`, { cache: "no-store" });
  return parseResponse<StatsResponse>(res);
}

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
      "X-Admin-Token": token,
    },
  });
  return parseResponse<T>(res);
}

export const adminApi = {
  resetCache: () => adminFetch<{ ok: boolean; deleted: number }>("/api/admin/cache/reset", { method: "POST", body: "{}" }),
  setThreshold: (value: number) => adminFetch<{ ok: boolean; threshold: number }>("/api/admin/threshold", { method: "POST", body: JSON.stringify({ value }) }),
  runAudit: (limit = 5) => adminFetch<{ ok: boolean; audited: number; passed: number; failed: number; unclear: number }>("/api/admin/audit/run", { method: "POST", body: JSON.stringify({ limit }) }),
  evalSeed: (pairs: unknown[]) => adminFetch<{ ok: boolean; inserted: number }>("/api/admin/eval/seed", { method: "POST", body: JSON.stringify({ pairs }) }),
  evalRun: (runId: string, after = 0, limit = 8) => adminFetch<{ ok: boolean; processed: number; nextAfter: number | null }>("/api/admin/eval/run", { method: "POST", body: JSON.stringify({ runId, after, limit }) }),
  evalFinish: (runId: string) => adminFetch<{ ok: boolean; runId: string }>("/api/admin/eval/finish", { method: "POST", body: JSON.stringify({ runId }) }),
  benchRun: (runId: string, items: unknown[]) => adminFetch<{ ok: boolean; results: unknown[] }>("/api/admin/benchmark/run", { method: "POST", body: JSON.stringify({ runId, items }) }),
  benchFinish: (runId: string) => adminFetch<{ ok: boolean; runId: string }>("/api/admin/benchmark/finish", { method: "POST", body: JSON.stringify({ runId }) }),
  labelsNext: (n = 10) => adminFetch<{ ok: boolean; items: Array<{ id: string; lang: string; question: string; answer: string }> }>(`/api/admin/labels/next?n=${n}`),
  saveLabel: (entryId: string, label: "ok" | "bad") => adminFetch<{ ok: boolean }>("/api/admin/labels", { method: "POST", body: JSON.stringify({ entryId, label }) }),
};
