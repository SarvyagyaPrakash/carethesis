import type { SweepPoint } from "../../shared/types";

export interface ProbeRecord {
  score: number | null;
  matchedGroup: string | null;
  group: string;
  isTrap: boolean;
}

export function rate(n: number, d: number): number | null {
  return d === 0 ? null : n / d;
}

// 95% Wilson score interval for proportion k / n (z = 1.96).
export function wilson(k: number, n: number): { lo: number; hi: number } {
  if (n <= 0) return { lo: 0, hi: 0 };
  const p = Math.max(0, Math.min(1, k / n));
  const z = 1.96;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = p + z2 / (2 * n);
  const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n);
  return {
    lo: Math.max(0, (center - margin) / denom),
    hi: Math.min(1, (center + margin) / denom),
  };
}

export function cohenKappa(a: boolean[], b: boolean[]): number | null {
  const n = a.length;
  if (n < 2 || n !== b.length) return null;

  let agree = 0;
  let aTrue = 0;
  let bTrue = 0;
  for (let i = 0; i < n; i++) {
    if (a[i] === b[i]) agree++;
    if (a[i]) aTrue++;
    if (b[i]) bTrue++;
  }

  const po = agree / n;
  const pTrue = (aTrue / n) * (bTrue / n);
  const pFalse = ((n - aTrue) / n) * ((n - bTrue) / n);
  const pe = pTrue + pFalse;
  if (pe === 1) return null;

  return (po - pe) / (1 - pe);
}

export function sweepFromProbes(
  probes: ProbeRecord[],
  thresholds: number[],
): SweepPoint[] {
  const probeCount = probes.length;
  return thresholds.map((threshold) => {
    const rounded = Number(threshold.toFixed(4));
    let hits = 0;
    let wrongHits = 0;
    let trapHits = 0;

    for (const p of probes) {
      if (p.score !== null && p.score >= rounded) {
        hits++;
        if (p.isTrap) {
          trapHits++;
          wrongHits++;
        } else if (p.matchedGroup !== p.group) {
          wrongHits++;
        }
      }
    }

    return {
      threshold: rounded,
      hits,
      wrongHits,
      trapHits,
      probeCount,
      hitRate: rate(hits, probeCount),
      wrongHitRate: rate(wrongHits, hits),
    };
  });
}
