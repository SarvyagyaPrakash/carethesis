import { describe, expect, it } from "vitest";
import { findSkewAngle } from "./deskew";

describe("src/features/report/ocr/deskew", () => {
  it("detects synthetic skewed horizontal stripes and returns ~correct deskew angle", () => {
    const w = 120;
    const h = 120;
    const gray = new Uint8ClampedArray(w * h).fill(255);
    const skewDeg = 5;
    const rad = (skewDeg * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;

    // Draw dark lines tilted by +5 degrees so deskew should return around -5 degrees.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const origY = -(x - cx) * Math.sin(rad) + (y - cy) * Math.cos(rad) + cy;
        if (Math.abs((origY % 15) - 7) <= 1) {
          gray[y * w + x] = 20;
        }
      }
    }

    const detected = findSkewAngle(gray, w, h);
    expect(Math.abs(detected - skewDeg)).toBeLessThanOrEqual(1.5);
  });

  it("returns 0 for already straight stripes", () => {
    const w = 100;
    const h = 100;
    const gray = new Uint8ClampedArray(w * h).fill(255);
    for (let y = 10; y < 90; y += 15) {
      for (let x = 10; x < 90; x++) {
        gray[y * w + x] = 10;
      }
    }
    expect(findSkewAngle(gray, w, h)).toBe(0);
  });
});
