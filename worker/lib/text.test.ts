import { describe, expect, it } from "vitest";
import {
  countUnits,
  cutAtSentence,
  extractNumbers,
  normalizeForLang,
  numbersMatch,
  sha256Hex,
} from "./text";

describe("worker/lib/text", () => {
  it("normalizes English and removes apostrophes and punctuation", () => {
    expect(normalizeForLang("Can't  breathe!", "en")).toBe(" cant breathe ");
  });

  it("strips accents in Spanish", () => {
    expect(normalizeForLang("¿Dolor de pecho o presión?", "es")).toBe(
      " dolor de pecho o presion ",
    );
  });

  it("keeps combining marks in Hindi", () => {
    const out = normalizeForLang("साँस लेने में तकलीफ", "hi");
    expect(out).toBe(" साँस लेने में तकलीफ ");
  });

  it("counts words and CJK characters accurately", () => {
    expect(countUnits("a b c", "words")).toBe(3);
    expect(countUnits("你好 世界", "chars")).toBe(4);
  });

  it("cuts Chinese text at the last sentence boundary within the limit", () => {
    const text = "第一句话很清楚。第二句话也很长很长。";
    const cut = cutAtSentence(text, 10, "chars");
    expect(cut).toBe("第一句话很清楚。");
  });

  it("extracts and compares numbers across scripts", () => {
    expect(extractNumbers("500 mg and 3,5 mL")).toEqual(["3.5", "500"]);
    expect(numbersMatch("500 mg", "500 mg")).toBe(true);
    expect(numbersMatch("500 mg", "650 mg")).toBe(false);
    expect(numbersMatch("१२ दिन", "12 days")).toBe(true);
  });

  it("computes deterministic sha256Hex", async () => {
    const h1 = await sha256Hex("hello");
    const h2 = await sha256Hex("hello");
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
  });
});
