import { describe, expect, it } from "vitest";
import { bradleyThreshold, normalizeContrast } from "./binarize";

describe("Private OCR binarization", () => {
  it("normalizes low-contrast grayscale values across 0..255", () => {
    const input = new Uint8ClampedArray([100, 125, 150]);
    const out = normalizeContrast(input);
    expect(out[0]).toBe(0);
    expect(out[1]).toBe(128);
    expect(out[2]).toBe(255);
  });

  it("separates dark ink from uneven shaded background using Bradley threshold", () => {
    const w = 12;
    const h = 12;
    const gray = new Uint8ClampedArray(w * h);
    // Simulate a shaded gradient background (120..220) with a dark ink stroke in the center.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        gray[y * w + x] = 140 + Math.round((x / w) * 80);
      }
    }
    gray[6 * w + 5] = 40;
    gray[6 * w + 6] = 45;

    const bin = bradleyThreshold(gray, w, h, 0.15);
    expect(bin[6 * w + 5]).toBe(0);
    expect(bin[6 * w + 6]).toBe(0);
    expect(bin[0]).toBe(255);
    expect(bin[w * h - 1]).toBe(255);
  });
});
