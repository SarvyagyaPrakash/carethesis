import { fetchWithTimeout } from "./http";

const LLM_TIMEOUT_MS = 20_000;
const STT_TIMEOUT_MS = 30_000;

export class GroqProviderError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface GroqChatOptions {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface GroqChatResult {
  text: string;
  usage: ChatUsage;
  rateLimit: Record<string, string>;
}

interface OpenAIChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
  usage?: ChatUsage;
  error?: { message?: string };
}

function extractRateLimitHeaders(headers: Headers): Record<string, string> {
  const rateLimit: Record<string, string> = {};
  headers.forEach((value, key) => {
    if (key.toLowerCase().startsWith("x-ratelimit-")) {
      rateLimit[key.toLowerCase()] = value;
    }
  });
  return rateLimit;
}

// Calls Groq's OpenAI-compatible chat completions endpoint.
export async function groqChat(opts: GroqChatOptions): Promise<GroqChatResult> {
  const res = await fetchWithTimeout(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.2,
        ...(opts.maxTokens !== undefined ? { max_tokens: opts.maxTokens } : {}),
      }),
    },
    LLM_TIMEOUT_MS,
  );

  const rateLimit = extractRateLimitHeaders(res.headers);
  const data = (await res.json()) as OpenAIChatResponse;

  if (!res.ok) {
    const msg = data.error?.message ?? `Groq HTTP ${res.status}`;
    throw new GroqProviderError(msg, res.status);
  }

  const text = data.choices?.[0]?.message?.content ?? "";
  return { text, usage: data.usage ?? {}, rateLimit };
}

// Transcribes audio via Groq Whisper (multipart form upload).
export async function groqTranscribe(opts: {
  apiKey: string;
  model: string;
  audioBytes: Uint8Array;
  filename: string;
  language?: string;
}): Promise<string> {
  const form = new FormData();
  const copy = new Uint8Array(opts.audioBytes);
  form.append("file", new Blob([copy], { type: "audio/wav" }), opts.filename);
  form.append("model", opts.model);
  if (opts.language) {
    form.append("language", opts.language);
  }
  form.append("response_format", "json");
  form.append("temperature", "0");

  const res = await fetchWithTimeout(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.apiKey}` },
      body: form,
    },
    STT_TIMEOUT_MS,
  );

  const data = (await res.json()) as { text?: string; error?: { message?: string } };
  if (!res.ok) {
    throw new Error(data.error?.message ?? `Groq STT HTTP ${res.status}`);
  }

  return data.text ?? "";
}
