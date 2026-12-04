import { describe, expect, it } from "vitest";
import { cohenKappa, rate, sweepFromProbes } from "./stats";

describe("worker/lib/stats", () => {
  it("computes rate and handles zero denominator", () => {
    expect(rate(3, 4)).toBe(0.75);
    expect(rate(0, 0)).toBeNull();
  });

  it("computes Cohen's kappa matching hand calculation", () => {
    // 10 items:
    // a = [T, T, T, T, T, T, F, F, F, F] (6 T, 4 F)
    // b = [T, T, T, T, T, F, T, F, F, F] (6 T, 4 F)
    // Agreements: 5 TT + 3 FF = 8 => po = 0.8
    // Expected agreement: pe = (0.6 * 0.6) + (0.4 * 0.4) = 0.36 + 0.16 = 0.52
    // kappa = (0.8 - 0.52) / (1 - 0.52) = 0.28 / 0.48 = 7/12 ≈ 0.583333
    const a = [true, true, true, true, true, true, false, false, false, false];
    const b = [true, true, true, true, true, false, true, false, false, false];
    const k = cohenKappa(a, b);
    expect(k).not.toBeNull();
    expect(k!).toBeCloseTo(0.28 / 0.48, 6);
  });

  it("returns null for kappa when <2 items or pe=1", () => {
    expect(cohenKappa([true], [true])).toBeNull();
    expect(cohenKappa([true, true], [true, true])).toBeNull();
  });

  it("computes threshold sweep metrics from probes", () => {
    const probes = [
      { score: 0.92, matchedGroup: "g1", group: "g1", isTrap: false },
      { score: 0.85, matchedGroup: "g2", group: "g1", isTrap: false },
      { score: 0.89, matchedGroup: "g1", group: "trap1", isTrap: true },
      { score: null, matchedGroup: null, group: "g2", isTrap: false },
    ];
    const sweep = sweepFromProbes(probes, [0.85, 0.9]);
    expect(sweep[0]).toEqual({
      threshold: 0.85,
      hits: 3,
      wrongHits: 2,
      trapHits: 1,
      probeCount: 4,
      hitRate: 0.75,
      wrongHitRate: 2 / 3,
    });
    expect(sweep[1]).toEqual({
      threshold: 0.9,
      hits: 1,
      wrongHits: 0,
      trapHits: 0,
      probeCount: 4,
      hitRate: 0.25,
      wrongHitRate: 0,
    });
  });
});
