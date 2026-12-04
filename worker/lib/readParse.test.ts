import { describe, expect, it } from "vitest";
import { parseReadOutput } from "./readParse";

describe("worker/lib/readParse", () => {
  it("parses valid JSON output", () => {
    const res = parseReadOutput(
      JSON.stringify({
        legibility: "good",
        language: "en",
        patientSpecies: "human",
        lines: [{ kind: "row", text: "Hb | 12.5", cells: ["Hb", "12.5"], box: [10, 20, 300, 50] }],
      }),
    );
    expect(res.legibility).toBe("good");
    expect(res.lines).toHaveLength(1);
    expect(res.lines[0].box).toEqual([10, 20, 300, 50]);
  });

  it("strips code fences and <think> tags", () => {
    const raw = `<think>reasoning here</think>\n\`\`\`json\n{"legibility":"fair","language":"hi","patientSpecies":"unknown","lines":[{"kind":"heading","text":"Report"}]}\n\`\`\``;
    const res = parseReadOutput(raw);
    expect(res.language).toBe("hi");
    expect(res.lines[0].kind).toBe("heading");
  });

  it("throws on truncated JSON or empty lines", () => {
    expect(() => parseReadOutput('{"legibility":"good","lines":[')).toThrow();
    expect(() => parseReadOutput('{"legibility":"good","lines":[]}')).toThrow();
  });

  it("trims >150 lines, drops bad boxes, and maps unknown kind to text", () => {
    const many = Array.from({ length: 170 }, (_, i) => ({
      kind: i === 0 ? "weird_kind" : "text",
      text: `Line ${i}`,
      box: i === 0 ? [500, 10, 200, 50] : i === 1 ? [0, 0, 1200, 50] : [10, 10, 100, 30],
    }));
    const res = parseReadOutput(
      JSON.stringify({ legibility: "poor", language: "en", patientSpecies: "non-human", lines: many }),
    );
    expect(res.lines).toHaveLength(150);
    expect(res.lines[0].kind).toBe("text");
    expect(res.lines[0].box).toBeUndefined();
    expect(res.lines[1].box).toBeUndefined();
    expect(res.lines[2].box).toEqual([10, 10, 100, 30]);
    expect(res.patientSpecies).toBe("non-human");
  });
});
