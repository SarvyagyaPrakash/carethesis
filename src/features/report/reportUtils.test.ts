import { describe, expect, it } from "vitest";
import type { ReadLine } from "../../../shared/types";
import type { PassageRecord } from "../../storage/db";
import { pickRelevantLineBoxes } from "./reportUtils";

describe("pickRelevantLineBoxes", () => {
  const pgLines: ReadLine[] = [
    { kind: "row", text: "WBC 6.4 K/uL", box: [50, 100, 400, 130] },
    { kind: "row", text: "RBC 4.8 M/uL", box: [50, 140, 400, 170] },
    { kind: "row", text: "Hemoglobin 10.2 g/dL", box: [50, 180, 400, 210] },
    { kind: "row", text: "Platelets 240 K/uL", box: [50, 220, 400, 250] },
  ];

  const passage: PassageRecord = {
    id: "c1:f1",
    passageId: "f1",
    chatId: "c1",
    fileId: "file1",
    fileLabel: "Report 1 · page 1",
    page: 1,
    order: 1,
    text: pgLines.map((l) => l.text).join("\n"),
    boxes: pgLines.map((l) => l.box!),
  };

  it("highlights only the specific line(s) mentioned in the answer", () => {
    const boxes = pickRelevantLineBoxes(
      [passage],
      pgLines,
      "Your hemoglobin is 10.2 g/dL, which is slightly below the typical adult range.",
    );
    expect(boxes).toEqual([[50, 180, 400, 210]]);
  });

  it("falls back to all passage boxes when no answer text is provided", () => {
    const boxes = pickRelevantLineBoxes([passage], pgLines);
    expect(boxes).toHaveLength(4);
  });
});
