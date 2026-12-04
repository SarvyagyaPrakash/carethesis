import { describe, expect, it } from "vitest";
import { INPUT_LIMITS } from "../../../shared/constants";
import type { FileRecord, MessageRecord, PassageRecord } from "../../storage/db";
import { buildAskPayload } from "./buildAskPayload";

function makeFile(id: string, idx: number): FileRecord {
  return {
    id,
    chatId: "c1",
    fileIndex: idx,
    label: `Report ${idx}`,
    name: `report_${idx}.pdf`,
    mime: "application/pdf",
    sizeBytes: 1000,
    pageCount: 1,
    legibility: "good",
    readingMode: "enhanced",
    patientSpecies: "human",
    createdAt: idx * 100,
  };
}

function makePassage(num: number, fileId: string, fileLabel: string, vec?: number[]): PassageRecord {
  return {
    id: `c1:f${num}`,
    passageId: `f${num}`,
    chatId: "c1",
    fileId,
    fileLabel,
    page: 1,
    order: num,
    text: `Passage ${num} clinical values`,
    boxes: [[10, 10, 200, 30]],
    vec,
  };
}

function makeMsg(idx: number, role: "user" | "assistant", text = `Message ${idx}`): MessageRecord {
  return { id: `m${idx}`, chatId: "c1", role, text, createdAt: idx * 100 };
}

describe("buildAskPayload", () => {
  it("1. sets hasFile=false when no passages exist", () => {
    const out = buildAskPayload({ question: "What is fever?", lang: "en", files: [], passages: [], messages: [] });
    expect(out.request.hasFile).toBe(false);
    expect(out.request.passages).toBeUndefined();
    expect(out.tech.hasFile).toBe(false);
  });

  it("2. keeps hasFile=true even for vague follow-up questions", () => {
    const f1 = makeFile("file1", 1);
    const p1 = makePassage(1, "file1", "Report 1 · page 1");
    const out = buildAskPayload({ question: "is that serious?", lang: "en", files: [f1], passages: [p1], messages: [] });
    expect(out.request.hasFile).toBe(true);
    expect(out.request.passages).toHaveLength(1);
  });

  it("3. sends all passages when count <= passagesMax", () => {
    const f1 = makeFile("file1", 1);
    const passages = [1, 2, 3].map((n) => makePassage(n, "file1", "Report 1 · page 1"));
    const out = buildAskPayload({ question: "explain", lang: "en", files: [f1], passages, messages: [] });
    expect(out.request.passages?.map((p) => p.id)).toEqual(["f1", "f2", "f3"]);
  });

  it("4. preserves first passage of every file when exceeding passagesMax", () => {
    const f1 = makeFile("file1", 1);
    const f2 = makeFile("file2", 2);
    const passages: PassageRecord[] = [];
    for (let i = 1; i <= 12; i++) passages.push(makePassage(i, "file1", "Report 1 · page 1", [1, 0]));
    for (let i = 13; i <= 24; i++) passages.push(makePassage(i, "file2", "Report 2 · page 1", [0, 1]));

    const out = buildAskPayload({
      question: "compare both",
      lang: "en",
      files: [f1, f2],
      passages,
      messages: [],
      questionVector: [1, 0],
    });
    const ids = out.request.passages?.map((p) => p.id) ?? [];
    expect(ids).toHaveLength(INPUT_LIMITS.passagesMax);
    expect(ids).toContain("f1");
    expect(ids).toContain("f13");
  });

  it("5. ranks remaining passages by cosine similarity", () => {
    const f1 = makeFile("file1", 1);
    const passages: PassageRecord[] = [];
    for (let i = 1; i <= 25; i++) {
      passages.push(makePassage(i, "file1", "Report 1 · page 1", i === 22 ? [1, 0] : [0, 1]));
    }
    const out = buildAskPayload({
      question: "specific row",
      lang: "en",
      files: [f1],
      passages,
      messages: [],
      questionVector: [1, 0],
    });
    expect(out.request.passages?.map((p) => p.id)).toContain("f22");
  });

  it("6. caps history to INPUT_LIMITS.historyMaxItems (last 6)", () => {
    const msgs = Array.from({ length: 10 }, (_, i) => makeMsg(i + 1, i % 2 === 0 ? "user" : "assistant"));
    const out = buildAskPayload({ question: "next?", lang: "en", files: [], passages: [], messages: msgs });
    expect(out.request.history).toHaveLength(INPUT_LIMITS.historyMaxItems);
    expect(out.request.history?.[0]?.text).toBe("Message 5");
    expect(out.request.history?.[5]?.text).toBe("Message 10");
  });

  it("7. truncates long history items to historyItemMaxChars", () => {
    const longMsg = makeMsg(1, "user", "a".repeat(900));
    const out = buildAskPayload({ question: "ok", lang: "en", files: [], passages: [], messages: [longMsg] });
    expect(out.request.history?.[0]?.text.length).toBe(INPUT_LIMITS.historyItemMaxChars);
  });

  it("8. never leaks boxes or vectors into AskRequest", () => {
    const f1 = makeFile("file1", 1);
    const p1 = makePassage(1, "file1", "Report 1 · page 1", [0.1, 0.2]);
    const out = buildAskPayload({ question: "read", lang: "en", files: [f1], passages: [p1], messages: [] });
    const raw = JSON.stringify(out.request);
    expect(raw).not.toContain("boxes");
    expect(raw).not.toContain("vec");
  });

  it("9. reports accurate tech metadata", () => {
    const f1 = makeFile("file1", 1);
    const p1 = makePassage(1, "file1", "Report 1 · page 1");
    const msgs = [makeMsg(1, "user"), makeMsg(2, "assistant")];
    const out = buildAskPayload({ question: "check", lang: "en", files: [f1], passages: [p1], messages: msgs });
    expect(out.tech).toEqual({
      hasFile: true,
      passageCount: 1,
      passageIds: ["f1"],
      historyLength: 2,
    });
  });

  it("10. never exceeds INPUT_LIMITS.totalPassageChars even when passage count <= passagesMax", () => {
    const f1 = makeFile("file1", 1);
    const bigText = "x".repeat(INPUT_LIMITS.passageMaxChars);
    const passages = Array.from({ length: 14 }, (_, i) => ({
      ...makePassage(i + 1, "file1", "Report 1 · page 1"),
      text: bigText,
    }));
    const out = buildAskPayload({ question: "explain", lang: "en", files: [f1], passages, messages: [] });
    const totalChars = (out.request.passages ?? []).reduce((s, p) => s + p.text.length, 0);
    expect(totalChars).toBeLessThanOrEqual(INPUT_LIMITS.totalPassageChars);
    expect(out.request.passages?.length).toBe(10);
  });
});
