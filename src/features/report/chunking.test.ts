import { describe, expect, it } from "vitest";
import { buildPassagesFromPages, mergeBoxesToLines } from "./chunking";

describe("src/features/report/chunking", () => {
  it("merges adjacent word boxes on the same line with padding", () => {
    const boxes = [
      { x: 10, y: 20, w: 30, h: 12 },
      { x: 48, y: 21, w: 40, h: 11 },
      { x: 12, y: 50, w: 35, h: 12 },
    ];
    const merged = mergeBoxesToLines(boxes, 2);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({ x: 8, y: 18, w: 82, h: 16 });
    expect(merged[1]).toEqual({ x: 10, y: 48, w: 39, h: 16 });
  });

  it("chunks words in both word mode and CJK char mode", () => {
    const words = Array.from({ length: 150 }, (_, i) => ({
      text: `word${i}`,
      confidence: 90,
      box: { x: 10, y: 10 + (i % 10) * 15, w: 40, h: 12 },
    }));
    const wordPassages = buildPassagesFromPages([{ page: 1, words }], "words");
    expect(wordPassages.length).toBeGreaterThanOrEqual(2);
    expect(wordPassages[0].id).toBe("f1");
    expect(wordPassages[0].ocrConfidence).toBe(90);

    const cjkWords = Array.from({ length: 80 }, () => ({
      text: "正常血糖",
      confidence: 95,
      box: { x: 10, y: 10, w: 30, h: 12 },
    }));
    const charPassages = buildPassagesFromPages([{ page: 1, words: cjkWords }], "chars");
    expect(charPassages.length).toBeGreaterThanOrEqual(2);
  });
});
