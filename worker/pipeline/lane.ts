import type { LangCode } from "../../shared/constants";
import { normalizeForLang, toAsciiDigits } from "../lib/text";
import { NORM_PERSONAL } from "../safety/redflags";

const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const LONG_DIGITS_RE = /\d{6,}/;
const PHONE_CANDIDATE_RE = /\+?\d[\d\s\-().]{5,}\d/g;

export function hasEmail(text: string): boolean {
  return EMAIL_RE.test(text);
}

export function hasLongDigitRun(text: string): boolean {
  return LONG_DIGITS_RE.test(toAsciiDigits(text));
}

export function hasPhoneLike(text: string): boolean {
  const ascii = toAsciiDigits(text);
  const matches = ascii.match(PHONE_CANDIDATE_RE) ?? [];
  return matches.some((m) => m.replace(/\D/g, "").length >= 7);
}

// Determines whether a question looks personal (should never be cached).
export function isPersonal(text: string, lang: LangCode): boolean {
  if (hasEmail(text) || hasPhoneLike(text) || hasLongDigitRun(text)) {
    return true;
  }

  const normLang = normalizeForLang(text, lang);
  const normEn = lang === "en" ? normLang : normalizeForLang(text, "en");

  return (
    NORM_PERSONAL.en.some((p) => normEn.includes(p)) ||
    (lang !== "en" && NORM_PERSONAL[lang].some((p) => normLang.includes(p)))
  );
}
