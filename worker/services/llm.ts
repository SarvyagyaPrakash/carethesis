import { USER_KEY_MODELS } from "../../shared/constants";
import { groqChat, GroqProviderError } from "./groq";
import { hfChat, HfProviderError } from "./huggingface";

export type UserKeyProvider = keyof typeof USER_KEY_MODELS;

export class UserKeyRejectedError extends Error {
  constructor(message = "The provided API key or model was rejected") {
    super(message);
  }
}

export class UpstreamUnavailableError extends Error {
  constructor(message = "All AI providers are currently unavailable") {
    super(message);
  }
}

export interface GenerateRequest {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
  userKey?: {
    provider: UserKeyProvider;
    key: string;
    model?: string;
  };
  forceGroqFail?: boolean;
}

export interface GenerateResult {
  text: string;
  provider: "groq" | "huggingface";
  model: string;
  usedUserKey: boolean;
  usedBackup: boolean;
}

function isAllowedUserModel(provider: UserKeyProvider, model: string): boolean {
  const allowed: readonly string[] = USER_KEY_MODELS[provider];
  return allowed.includes(model);
}

// Calls user key (if provided) -> our Groq main model -> our HF backup model.
export async function generate(env: Env, req: GenerateRequest): Promise<GenerateResult> {
  const messages = [
    { role: "system" as const, content: req.system },
    { role: "user" as const, content: req.user },
  ];

  // (a) Optional user-supplied key for main LLM only.
  if (req.userKey) {
    const { provider, key } = req.userKey;
    const defaultModel = USER_KEY_MODELS[provider][0];
    const model = req.userKey.model || defaultModel;

    if (!isAllowedUserModel(provider, model)) {
      throw new UserKeyRejectedError("Unsupported model for user key");
    }

    try {
      if (provider === "groq") {
        const res = await groqChat({
          apiKey: key,
          model,
          messages,
          temperature: req.temperature,
          maxTokens: req.maxTokens,
        });
        return { text: res.text, provider: "groq", model, usedUserKey: true, usedBackup: false };
      } else {
        const text = await hfChat({
          token: key,
          model,
          messages,
          temperature: req.temperature,
          maxTokens: req.maxTokens,
        });
        return {
          text,
          provider: "huggingface",
          model,
          usedUserKey: true,
          usedBackup: false,
        };
      }
    } catch (err: unknown) {
      if (
        (err instanceof GroqProviderError || err instanceof HfProviderError) &&
        (err.status === 401 || err.status === 403)
      ) {
        throw new UserKeyRejectedError("Your API key was rejected by the provider");
      }
      // Other failures (429/5xx/timeout) fall through to project keys.
    }
  }

  // (b) Project Groq main model
  if (!req.forceGroqFail && env.GROQ_API_KEY) {
    try {
      const res = await groqChat({
        apiKey: env.GROQ_API_KEY,
        model: env.GROQ_MAIN_MODEL,
        messages,
        temperature: req.temperature,
        maxTokens: req.maxTokens,
      });
      return {
        text: res.text,
        provider: "groq",
        model: env.GROQ_MAIN_MODEL,
        usedUserKey: false,
        usedBackup: false,
      };
    } catch {
      // Fall through to Hugging Face backup
    }
  }

  // (c) Project Hugging Face backup model
  if (env.HF_TOKEN) {
    try {
      const text = await hfChat({
        token: env.HF_TOKEN,
        model: env.HF_BACKUP_MODEL,
        messages,
        temperature: req.temperature,
        maxTokens: req.maxTokens,
      });
      return {
        text,
        provider: "huggingface",
        model: env.HF_BACKUP_MODEL,
        usedUserKey: false,
        usedBackup: true,
      };
    } catch {
      // Both failed
    }
  }

  throw new UpstreamUnavailableError();
}
