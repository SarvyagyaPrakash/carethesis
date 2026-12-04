import type { LangCode } from "../../shared/constants";

const DEVANAGARI_ZERO = 0x0966;
const BENGALI_ZERO = 0x09e6;

// Map Devanagari (०-९) and Bengali (০-৯) digits to ASCII 0-9 so number checks work across scripts.
export function toAsciiDigits(text: string): string {
  return text.replace(/[\u0966-\u096F\u09E6-\u09EF]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const digit = code >= BENGALI_ZERO ? code - BENGALI_ZERO : code - DEVANAGARI_ZERO;
    return String(digit);
  });
}

// Normalizes text consistently for phrase matching without breaking Indic combining marks.
export function normalizeForLang(text: string, lang: LangCode): string {
  let s = toAsciiDigits(text).normalize("NFKC");

  if (lang === "en" || lang === "es") {
    s = s.normalize("NFD").replace(/[\u0300-\u036F]/g, "").normalize("NFC");
  }

  s = s
    .toLowerCase()
    .replace(/['’ʼ‘]/g, "")
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return s ? ` ${s} ` : " ";
}

export function countUnits(text: string, mode: "words" | "chars"): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  if (mode === "chars") {
    return Array.from(trimmed.replace(/\s+/g, "")).length;
  }
  return trimmed.split(/\s+/).length;
}

const SENTENCE_END_RE = /[.!?。！？।]/;

// Cuts text at the longest sentence boundary within `limit`, or hard-cuts if none exists.
export function cutAtSentence(
  text: string,
  limit: number,
  mode: "words" | "chars",
): string {
  if (countUnits(text, mode) <= limit) {
    return text.trim();
  }

  const chars = Array.from(text.trim());
  let bestEnd = -1;
  for (let i = 0; i < chars.length; i++) {
    if (SENTENCE_END_RE.test(chars[i])) {
      const candidate = chars.slice(0, i + 1).join("").trim();
      if (countUnits(candidate, mode) <= limit) {
        bestEnd = i + 1;
      } else {
        break;
      }
    }
  }

  if (bestEnd > 0) {
    return chars.slice(0, bestEnd).join("").trim();
  }

  // Fallback hard-cut when no sentence punctuation appears within the limit.
  if (mode === "chars") {
    let count = 0;
    const out: string[] = [];
    for (const ch of chars) {
      if (!/\s/.test(ch)) {
        if (count >= limit) break;
        count++;
      }
      out.push(ch);
    }
    return out.join("").trim();
  }

  return text.trim().split(/\s+/).slice(0, limit).join(" ");
}

// Extracts all numbers (with commas normalized to dots) as a sorted array for shape comparison.
export function extractNumbers(text: string): string[] {
  const ascii = toAsciiDigits(text);
  const matches = ascii.match(/\d+(?:[.,]\d+)?/g) ?? [];
  return matches.map((m) => m.replace(",", ".")).sort();
}

export function numbersMatch(a: string, b: string): boolean {
  const numsA = extractNumbers(a);
  const numsB = extractNumbers(b);
  if (numsA.length !== numsB.length) return false;
  return numsA.every((val, idx) => val === numsB[idx]);
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
