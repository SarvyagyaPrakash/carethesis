import { describe, expect, it } from "vitest";
import {
  CACHE_MAX_ENTRIES,
  DOCTOR_LINE,
  EMBEDDING_DIMS,
  EMERGENCY_MESSAGE,
  KB_MAX_CHUNKS,
  LABELS,
  LANGUAGES,
  NONHUMAN_MESSAGE,
  NOTICE_TEXT,
  ORIGIN_LABELS,
  PRIVACY_MAIN,
  QUICK_ASK_MAX_WORDS,
  READ_LIMITS,
} from "./constants";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

// WCAG 2.1 relative luminance formula
function relativeLuminance(hex: string): number {
  const channels = hexToRgb(hex).map((v) => {
    const srgb = v / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("shared/constants", () => {
  it("1. LANGUAGES has 6 entries in order with unique codes and valid fields", () => {
    expect(LANGUAGES.map((l) => l.code)).toEqual(["en", "hi", "es", "bn", "zh", "ja"]);
    const uniqueCodes = new Set(LANGUAGES.map((l) => l.code));
    expect(uniqueCodes.size).toBe(6);

    for (const lang of LANGUAGES) {
      expect(lang.whisper.length).toBeGreaterThan(0);
      expect(lang.tesseract.length).toBeGreaterThan(0);
      expect(lang.llmName.length).toBeGreaterThan(0);
      if (lang.code === "zh" || lang.code === "ja") {
        expect(lang.lengthMode).toBe("chars");
      } else {
        expect(lang.lengthMode).toBe("words");
      }
    }
  });

  it("2. LABELS has 4 keys, distinct colours, and WCAG contrast >= 4.5", () => {
    const keys = Object.keys(LABELS);
    expect(keys).toEqual(["green", "blue", "orange", "red"]);

    const colors = Object.values(LABELS).map((l) => l.color);
    expect(new Set(colors).size).toBe(4);

    for (const label of Object.values(LABELS)) {
      const ratio = contrastRatio(label.color, label.soft);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("3. PRIVACY_MAIN matches exact approved wording", () => {
    expect(PRIVACY_MAIN).toBe(
      "We don't store your files, voice, or personal questions. Common general questions and their answers may be kept without any name or account, to make replies faster.",
    );
  });

  it("4. DOCTOR_LINE and EMERGENCY_MESSAGE exist for every language and emergency includes 112", () => {
    for (const lang of LANGUAGES) {
      expect(DOCTOR_LINE[lang.code].trim().length).toBeGreaterThan(0);
      expect(EMERGENCY_MESSAGE[lang.code].trim().length).toBeGreaterThan(0);
      expect(EMERGENCY_MESSAGE[lang.code]).toContain("112");
    }
  });

  it("5. QUICK_ASK_MAX_WORDS and ORIGIN_LABELS match spec", () => {
    expect(QUICK_ASK_MAX_WORDS).toBe(100);
    expect(ORIGIN_LABELS.cache).toBe("Checked against sources");
    expect(ORIGIN_LABELS.fresh).toBe("Freshly generated based on the sources provided");
  });

  it("6. Vectorize total dimensions stay below 4,000,000", () => {
    const totalDims = (CACHE_MAX_ENTRIES + KB_MAX_CHUNKS) * EMBEDDING_DIMS;
    expect(totalDims).toBeLessThan(4_000_000);
  });

  it("7. NONHUMAN_MESSAGE exists for all 6 languages and READ_LIMITS/NOTICE_TEXT are present", () => {
    for (const lang of LANGUAGES) {
      expect(NONHUMAN_MESSAGE[lang.code].trim().length).toBeGreaterThan(0);
    }
    expect(READ_LIMITS.maxPagesPerFile).toBe(10);
    expect(READ_LIMITS.maxFilesPerChat).toBe(5);
    expect(NOTICE_TEXT.file_unreadable.length).toBeGreaterThan(0);
  });
});
