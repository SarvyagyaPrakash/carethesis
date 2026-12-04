import type { LangCode } from "../../shared/constants";
import { normalizeForLang } from "../lib/text";
import { PERSONAL_MARKERS, RED_FLAGS, URGENCY } from "./redflag-data";

export type RedFlagResult = "none" | "info_aside" | "emergency" | "self_harm";

// Preserve explicit boundary spaces (e.g. " my ") while normalizing phrase content.
function normalizePhrase(phrase: string, lang: LangCode): string {
  const lead = phrase.startsWith(" ") ? " " : "";
  const trail = phrase.endsWith(" ") ? " " : "";
  const core = normalizeForLang(phrase, lang).trim();
  return `${lead}${core}${trail}`;
}

function normalizeList(phrases: string[], lang: LangCode): string[] {
  return phrases.map((p) => normalizePhrase(p, lang)).filter((p) => p.trim().length > 0);
}

const NORM_FLAGS = Object.fromEntries(
  (Object.keys(RED_FLAGS) as LangCode[]).map((lang) => [
    lang,
    {
      emergency: normalizeList(RED_FLAGS[lang].emergency, lang),
      selfHarm: normalizeList(RED_FLAGS[lang].selfHarm, lang),
      info: normalizeList(RED_FLAGS[lang].info, lang),
    },
  ]),
) as Record<LangCode, { emergency: string[]; selfHarm: string[]; info: string[] }>;

export const NORM_PERSONAL = Object.fromEntries(
  (Object.keys(PERSONAL_MARKERS) as LangCode[]).map((lang) => [
    lang,
    normalizeList(PERSONAL_MARKERS[lang], lang),
  ]),
) as Record<LangCode, string[]>;

const NORM_URGENCY = Object.fromEntries(
  (Object.keys(URGENCY) as LangCode[]).map((lang) => [
    lang,
    normalizeList(URGENCY[lang], lang),
  ]),
) as Record<LangCode, string[]>;

function hasAny(normText: string, phrases: string[]): boolean {
  return phrases.some((p) => normText.includes(p));
}

// Runs rule-based emergency and self-harm detection before cache or LLM.
export function detectRedFlag(text: string, lang: LangCode): RedFlagResult {
  const normLang = normalizeForLang(text, lang);
  const normEn = lang === "en" ? normLang : normalizeForLang(text, "en");

  if (
    hasAny(normEn, NORM_FLAGS.en.selfHarm) ||
    (lang !== "en" && hasAny(normLang, NORM_FLAGS[lang].selfHarm))
  ) {
    return "self_harm";
  }

  const isEmergency =
    hasAny(normEn, NORM_FLAGS.en.emergency) ||
    (lang !== "en" && hasAny(normLang, NORM_FLAGS[lang].emergency));

  if (!isEmergency) {
    return "none";
  }

  const isInfo =
    hasAny(normEn, NORM_FLAGS.en.info) ||
    (lang !== "en" && hasAny(normLang, NORM_FLAGS[lang].info));

  const hasPersonal =
    hasAny(normEn, NORM_PERSONAL.en) ||
    (lang !== "en" && hasAny(normLang, NORM_PERSONAL[lang]));

  const hasUrgency =
    hasAny(normEn, NORM_URGENCY.en) ||
    (lang !== "en" && hasAny(normLang, NORM_URGENCY[lang]));

  if (isInfo && !hasPersonal && !hasUrgency) {
    return "info_aside";
  }

  return "emergency";
}
