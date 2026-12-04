import { describe, expect, it } from "vitest";
import { computeBenchmarkShadowMetrics, shouldSampleHit } from "./shadow";
import { wilson } from "./stats";
import { isAllowedSettingKey, validateSettingValue } from "../services/settings";

describe("shadow audit & settings", () => {
  it("samples only non-benchmark, cacheable, distinct questions within rate", () => {
    expect(
      shouldSampleHit({
        isBenchmark: true,
        isCacheable: true,
        askedQuestion: "What is fever?",
        entryQuestion: "What causes fever?",
        sampleRate: 1,
        rand: 0,
      }),
    ).toBe(false);

    expect(
      shouldSampleHit({
        isBenchmark: false,
        isCacheable: true,
        askedQuestion: "What is fever?",
        entryQuestion: "  what is   fever? ",
        sampleRate: 1,
        rand: 0,
      }),
    ).toBe(false);

    expect(
      shouldSampleHit({
        isBenchmark: false,
        isCacheable: true,
        askedQuestion: "What is normal blood pressure?",
        entryQuestion: "What is normal blood pressure for children?",
        sampleRate: 0.15,
        rand: 0.1,
      }),
    ).toBe(true);

    expect(
      shouldSampleHit({
        isBenchmark: false,
        isCacheable: true,
        askedQuestion: "What is normal blood pressure?",
        entryQuestion: "What is normal blood pressure for children?",
        sampleRate: 0.15,
        rand: 0.5,
      }),
    ).toBe(false);
  });

  it("computes benchmark shadow metrics accurately", () => {
    const m = computeBenchmarkShadowMetrics(
      [
        { score: 0.92, matchedGroup: "g1", group: "g1", isTrap: false, judgeVerdict: "same" },
        { score: 0.91, matchedGroup: "g2", group: "g2", isTrap: false, judgeVerdict: "different" },
        { score: 0.89, matchedGroup: "g1", group: "g1", isTrap: true, judgeVerdict: "different" },
        { score: 0.70, matchedGroup: "g1", group: "g2", isTrap: true, judgeVerdict: null },
      ],
      0.88,
    );
    expect(m.trueWrongHits).toBe(1);
    expect(m.judgeCatchOnWrongHits).toBe(1);
    expect(m.judgeFalseAlarmOnCorrectHits).toBe(0.5);
    expect(m.wrongHitRateAfterShadow).toBe(0);
  });

  it("enforces settings allow-list and value ranges", () => {
    expect(isAllowedSettingKey("hit_sample_rate")).toBe(true);
    expect(isAllowedSettingKey("cache_threshold_hi")).toBe(true);
    expect(isAllowedSettingKey("cache_threshold_zz")).toBe(false);
    expect(isAllowedSettingKey("admin_token")).toBe(false);

    expect(validateSettingValue("hit_sample_rate", "0.15").ok).toBe(true);
    expect(validateSettingValue("hit_sample_rate", "1.5").ok).toBe(false);
    expect(validateSettingValue("cache_langs", "en,es").ok).toBe(true);
    expect(validateSettingValue("cache_langs", "en,xx").ok).toBe(false);
  });

  it("computes 95% Wilson interval wilson(24, 30) around 0.63..0.91", () => {
    const ci = wilson(24, 30);
    expect(ci.lo).toBeGreaterThan(0.62);
    expect(ci.lo).toBeLessThan(0.65);
    expect(ci.hi).toBeGreaterThan(0.89);
    expect(ci.hi).toBeLessThan(0.92);
  });
});
