import { INPUT_LIMITS } from "../../../shared/constants";
import { embedApi } from "../../lib/api";
import type { LocalPassage } from "./chunking";

export function cosineSim(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export function topKPassages(
  queryVec: readonly number[],
  passageVecs: readonly number[][],
  passages: readonly LocalPassage[],
  k = 4,
): LocalPassage[] {
  const scored = passages.map((p, idx) => ({
    passage: p,
    score: cosineSim(queryVec, passageVecs[idx] ?? []),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k).map((s) => s.passage);
}

export async function embedPassagesInBatches(
  passages: LocalPassage[],
): Promise<number[][]> {
  const all: number[][] = [];
  for (let i = 0; i < passages.length; i += INPUT_LIMITS.embedBatchMax) {
    const batch = passages.slice(i, i + INPUT_LIMITS.embedBatchMax);
    const vecs = await embedApi(batch.map((p) => p.text.slice(0, INPUT_LIMITS.embedTextMaxChars)));
    all.push(...vecs);
  }
  return all;
}
