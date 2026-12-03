import { fetchWithTimeout } from "./http";
import type { ChatMessage } from "./groq";

const LLM_TIMEOUT_MS = 20_000;

export class HfProviderError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface HfChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string } | string;
}

// Calls Hugging Face Inference Providers router. Uses only message.content (ignores reasoning).
export async function hfChat(opts: {
  token: string;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const res = await fetchWithTimeout(
    "https://router.huggingface.co/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.token}`,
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

  let data: HfChatResponse = {};
  try {
    data = (await res.json()) as HfChatResponse;
  } catch {
    // Non-JSON error body
  }

  if (!res.ok) {
    const errMsg =
      typeof data.error === "string"
        ? data.error
        : data.error?.message ?? `Hugging Face HTTP ${res.status}`;
    throw new HfProviderError(errMsg, res.status);
  }

  return data.choices?.[0]?.message?.content ?? "";
}
