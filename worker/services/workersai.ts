import { Buffer } from "node:buffer";

interface EmbeddingOutput {
  data?: number[][];
}

interface WhisperOutput {
  text?: string;
}

// Generates multilingual 1024-dim embeddings using Workers AI (@cf/baai/bge-m3).
export async function embedTexts(env: Env, texts: string[]): Promise<number[][]> {
  const result = (await env.AI.run(env.EMBEDDING_MODEL, {
    text: texts,
  })) as EmbeddingOutput;

  if (!result.data || !Array.isArray(result.data)) {
    throw new Error("Workers AI embedding response missing data array");
  }
  return result.data;
}

// Transcribes audio using Workers AI Whisper (@cf/openai/whisper-large-v3-turbo).
export async function transcribeCf(
  env: Env,
  audioBytes: Uint8Array,
  lang?: string,
): Promise<string> {
  const base64Audio = Buffer.from(audioBytes).toString("base64");
  const input: { audio: string; language?: string } = { audio: base64Audio };
  if (lang) {
    input.language = lang;
  }

  const result = (await env.AI.run(env.CF_WHISPER_MODEL, input)) as WhisperOutput;
  return result.text ?? "";
}
