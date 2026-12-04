import { describe, expect, it } from "vitest";
import { PASSAGE_ID_REGEX } from "../../shared/constants";
import { buildRetrievalQuery } from "./ask";
import { writerUserPrompt } from "./prompts";

describe("worker/pipeline/askHelpers", () => {
  it("appends last user turn to short retrieval queries (<8 words/chars)", () => {
    const q = buildRetrievalQuery("And is that serious?", "words", [
      { role: "user", text: "Is my hemoglobin low?" },
      { role: "assistant", text: "Your hemoglobin is 9.2 g/dL." },
    ]);
    expect(q).toBe("And is that serious? Is my hemoglobin low?");
  });

  it("keeps long queries (>=8 words) unchanged", () => {
    const longQ = "What does a fasting blood sugar of ninety nine mean for adults?";
    expect(
      buildRetrievalQuery(longQ, "words", [{ role: "user", text: "Old question" }]),
    ).toBe(longQ);
  });

  it("formats file passages with report labels and conversation history", () => {
    const prompt = writerUserPrompt(
      "How did it change?",
      [{ id: "f1", text: "Hemoglobin 9.2", fileLabel: "Report 1", page: 2 }],
      [{ role: "user", text: "Check my Hb" }],
    );
    expect(prompt).toContain("[f1 | Report 1 · page 2] Hemoglobin 9.2");
    expect(prompt).toContain("CONVERSATION SO FAR (for context only):");
    expect(prompt).toContain("User: Check my Hb");
  });

  it("validates passage IDs with PASSAGE_ID_REGEX", () => {
    expect(PASSAGE_ID_REGEX.test("f1")).toBe(true);
    expect(PASSAGE_ID_REGEX.test("f1234")).toBe(true);
    expect(PASSAGE_ID_REGEX.test("x1")).toBe(false);
    expect(PASSAGE_ID_REGEX.test("f12345")).toBe(false);
  });
});
