import type { LangCode } from "../../shared/constants";
import { normalizeForLang } from "../lib/text";
import { hasEmail, hasLongDigitRun, hasPhoneLike, isPersonal } from "./lane";

// Final privacy scrub before saving a general question to the shared cache.
export function canCacheQuestion(text: string, lang: LangCode): boolean {
  if (text.length > 200) return false;
  if (hasEmail(text) || hasPhoneLike(text) || hasLongDigitRun(text)) return false;
  if (isPersonal(text, lang)) return false;

  const normEn = normalizeForLang(text, "en");
  if (normEn.includes(" my name ") || normEn.includes(" name is ")) {
    return false;
  }
  return true;
}
