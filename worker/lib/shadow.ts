export interface ShadowProbeItem {
  score: number | null;
  matchedGroup: string | null;
  group: string;
  isTrap: boolean;
  judgeVerdict: string | null;
}

export function normalizeQuestion(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, " ");
}

export function shouldSampleHit(params: {
  isBenchmark: boolean;
  isCacheable: boolean;
  askedQuestion: string;
  entryQuestion: string;
  sampleRate: number;
  rand?: number;
}): boolean {
  if (params.isBenchmark || !params.isCacheable) return false;
  if (normalizeQuestion(params.askedQuestion) === normalizeQuestion(params.entryQuestion)) {
    return false;
  }
  const r = params.rand ?? Math.random();
  return r < params.sampleRate;
}

export function computeBenchmarkShadowMetrics(
  probes: ShadowProbeItem[],
  threshold: number,
): {
  trueWrongHits: number;
  judgeCatchOnWrongHits: number | null;
  judgeFalseAlarmOnCorrectHits: number | null;
  wrongHitRateAfterShadow: number | null;
} {
  const hits = probes.filter((p) => p.score !== null && p.score >= threshold);
  const wrongHits = hits.filter((p) => p.isTrap || p.matchedGroup !== p.group);
  const correctHits = hits.filter((p) => !p.isTrap && p.matchedGroup === p.group);

  const auditedWrong = wrongHits.filter((p) => p.judgeVerdict !== null);
  const caughtWrong = auditedWrong.filter((p) => p.judgeVerdict === "different").length;

  const auditedCorrect = correctHits.filter((p) => p.judgeVerdict !== null);
  const falseAlarmCorrect = auditedCorrect.filter((p) => p.judgeVerdict === "different").length;

  const remainingHits = hits.filter((p) => p.judgeVerdict !== "different");
  const remainingWrong = remainingHits.filter((p) => p.isTrap || p.matchedGroup !== p.group);

  return {
    trueWrongHits: wrongHits.length,
    judgeCatchOnWrongHits: auditedWrong.length > 0 ? caughtWrong / auditedWrong.length : null,
    judgeFalseAlarmOnCorrectHits:
      auditedCorrect.length > 0 ? falseAlarmCorrect / auditedCorrect.length : null,
    wrongHitRateAfterShadow:
      remainingHits.length > 0 ? remainingWrong.length / remainingHits.length : null,
  };
}
