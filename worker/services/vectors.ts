import type { LangCode } from "../../shared/constants";
import { embedTexts } from "./workersai";

export interface KbMetadata {
  doc: string;
  title: string;
  url: string;
  source: string;
  text: string;
  chunk: number;
}

export async function embedOne(env: Env, text: string): Promise<number[]> {
  const [vec] = await embedTexts(env, [text]);
  return vec;
}

export async function embedMany(env: Env, texts: string[]): Promise<number[][]> {
  return embedTexts(env, texts);
}

export async function cacheQuery(
  env: Env,
  vec: number[],
  lang: LangCode,
  topK: number,
): Promise<VectorizeMatches> {
  if (!env.VECTORIZE_CACHE) {
    throw new Error("VECTORIZE_CACHE binding missing");
  }
  return env.VECTORIZE_CACHE.query(vec, { topK, namespace: lang });
}

export async function cacheUpsert(
  env: Env,
  id: string,
  vec: number[],
  lang: LangCode,
): Promise<void> {
  if (!env.VECTORIZE_CACHE) {
    throw new Error("VECTORIZE_CACHE binding missing");
  }
  await env.VECTORIZE_CACHE.upsert([{ id, values: vec, namespace: lang }]);
}

export async function cacheDelete(env: Env, ids: string[]): Promise<void> {
  if (!env.VECTORIZE_CACHE || ids.length === 0) return;
  await env.VECTORIZE_CACHE.deleteByIds(ids);
}

export async function kbQuery(
  env: Env,
  vec: number[],
  topK: number,
): Promise<VectorizeMatches> {
  if (!env.VECTORIZE_KB) {
    throw new Error("VECTORIZE_KB binding missing");
  }
  return env.VECTORIZE_KB.query(vec, {
    topK,
    namespace: "kb",
    returnMetadata: "all",
  });
}

export async function kbUpsert(
  env: Env,
  items: Array<{ id: string; values: number[]; metadata: KbMetadata }>,
): Promise<VectorizeVectorMutation> {
  if (!env.VECTORIZE_KB) {
    throw new Error("VECTORIZE_KB binding missing");
  }
  return env.VECTORIZE_KB.upsert(
    items.map((item) => ({
      id: item.id,
      values: item.values,
      namespace: "kb",
      metadata: item.metadata as unknown as Record<string, VectorizeVectorMetadata>,
    })),
  );
}
