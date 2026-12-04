import { describe, expect, it } from "vitest";
import { cosineSim, topKPassages } from "./retrieval";

describe("src/features/report/retrieval", () => {
  it("ranks passages by cosine similarity and returns top k", () => {
    expect(cosineSim([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSim([1, 0], [0, 1])).toBeCloseTo(0);

    const passages = [
      { id: "f1", text: "A", boxes: [] },
      { id: "f2", text: "B", boxes: [] },
      { id: "f3", text: "C", boxes: [] },
    ];
    const vecs = [
      [0.1, 0.9],
      [0.95, 0.05],
      [0.6, 0.6],
    ];
    const top = topKPassages([1, 0], vecs, passages, 2);
    expect(top.map((p) => p.id)).toEqual(["f2", "f3"]);
  });
});
