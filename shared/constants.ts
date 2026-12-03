// Single source of truth shared by the React app and the Worker.
// NOTE: safety strings below need a native-speaker review before a public launch.

export const APP_NAME = "Carethesis";
export const APP_TAGLINE = "Plain-language health information, checked against sources.";
export const NOT_MEDICAL_ADVICE = "Educational demo. Not medical advice. Not for emergencies.";

export const LANGUAGES = [
  { code: "en", english: "English", native: "English", whisper: "en", tesseract: "eng", llmName: "English", lengthMode: "words" },
  { code: "hi", english: "Hindi", native: "हिन्दी", whisper: "hi", tesseract: "hin", llmName: "Hindi (Devanagari script)", lengthMode: "words" },
  { code: "es", english: "Spanish", native: "Español", whisper: "es", tesseract: "spa", llmName: "Spanish", lengthMode: "words" },
  { code: "bn", english: "Bengali", native: "বাংলা", whisper: "bn", tesseract: "ben", llmName: "Bengali (Bangla script)", lengthMode: "words" },
  { code: "zh", english: "Mandarin Chinese", native: "中文（简体）", whisper: "zh", tesseract: "chi_sim", llmName: "Simplified Chinese (Mandarin)", lengthMode: "chars" },
  { code: "ja", english: "Japanese", native: "日本語", whisper: "ja", tesseract: "jpn", llmName: "Japanese", lengthMode: "chars" },
] as const;
export type LangCode = (typeof LANGUAGES)[number]["code"];
export const DEFAULT_LANG: LangCode = "en";

// Four answer labels. Text colour (color) on soft background (soft) must keep contrast >= 4.5.
export const LABELS = {
  green:  { id: "green",  title: "Completely sure",   meaning: "Fully supported by the trusted sources shown.",                                  color: "#1E7B3A", soft: "#E6F4EA", highlight: "rgba(30,123,58,0.35)", icon: "check" },
  blue:   { id: "blue",   title: "Partly sure",       meaning: "Only partly supported, general information only, or the file text was unclear.", color: "#1A5FB4", soft: "#E8F0FE", highlight: "rgba(26,95,180,0.30)", icon: "info" },
  orange: { id: "orange", title: "Not sure",          meaning: "We could not find good support. Please visit a doctor.",                         color: "#A34D00", soft: "#FFF1E0", highlight: null,                   icon: "alert" },
  red:    { id: "red",    title: "Possible emergency", meaning: "Get urgent medical help now.",                                                   color: "#B3261E", soft: "#FDE8E8", highlight: null,                   icon: "siren" },
} as const;
export type LabelId = keyof typeof LABELS;

export const ORIGIN_LABELS = {
  cache: "Checked against sources",
  fresh: "Freshly generated based on the sources provided",
} as const;
export const CACHE_TOOLTIP = "This answer was checked automatically by AI against trusted sources. It was not reviewed by a doctor.";
export const SUPPORT_CHIPS = { full: "Fully supports", partial: "Partly supports" } as const;

// Privacy text. PRIVACY_MAIN is approved. The other two are proposed: confirm with the owner.
export const PRIVACY_MAIN =
  "We don't store your files, voice, or personal questions. Common general questions and their answers may be kept without any name or account, to make replies faster.";
export const PRIVACY_FILE_LINE =
  "Your file is read on your own device. Only the short passages needed to answer your question are sent for processing.";
export const PRIVACY_PROVIDER_LINE =
  "Your question is processed by an open-weight AI model hosted by Groq. Zero Data Retention is switched on, so Groq is asked not to keep it."; // keep only while ZDR is ON

export const DOCTOR_LINE: Record<LangCode, string> = {
  en: "This is general information, not medical advice. Please consult a doctor about your situation.",
  hi: "यह सामान्य जानकारी है, चिकित्सा सलाह नहीं। अपनी स्थिति के लिए कृपया किसी डॉक्टर से मिलें।",
  es: "Esta es información general, no consejo médico. Consulte a un médico sobre su situación.",
  bn: "এটি সাধারণ তথ্য, চিকিৎসা পরামর্শ নয়। আপনার অবস্থার জন্য অনুগ্রহ করে একজন ডাক্তারের সঙ্গে কথা বলুন।",
  zh: "以上仅为一般性信息，不构成医疗建议。请就您的具体情况咨询医生。",
  ja: "これは一般的な情報であり、医療上のアドバイスではありません。ご自身の状況については医師にご相談ください。",
};
export const EMERGENCY_MESSAGE: Record<LangCode, string> = {
  en: "This could be an emergency. Get urgent medical help now. Call your local emergency number (112 in India).",
  hi: "यह आपातकाल हो सकता है। तुरंत चिकित्सा सहायता लें। अपने स्थानीय आपातकालीन नंबर पर कॉल करें (भारत में 112)।",
  es: "Esto podría ser una emergencia. Busque atención médica urgente ahora. Llame a su número local de emergencias (112 en India).",
  bn: "এটি জরুরি অবস্থা হতে পারে। এখনই জরুরি চিকিৎসা সহায়তা নিন। আপনার স্থানীয় জরুরি নম্বরে ফোন করুন (ভারতে 112)।",
  zh: "这可能是紧急情况。请立即寻求紧急医疗救助，并拨打当地紧急电话（印度为112）。",
  ja: "緊急事態の可能性があります。今すぐ緊急の医療支援を受け、お住まいの地域の緊急電話番号に連絡してください（インドでは112）。",
};

// Quick Ask (no upload) limits. Report mode (upload) has NO limit.
export const QUICK_ASK_MAX_WORDS = 100;
export const QUICK_ASK_MAX_CHARS_CJK = 200; // used for zh and ja

// Retrieval and cache tuning (values are starting points; Part 3 tunes the threshold with a sweep).
export const EMBEDDING_DIMS = 1024;
export const CACHE_THRESHOLD_DEFAULT = 0.88;
export const CACHE_THRESHOLD_SWEEP = { min: 0.7, max: 0.98, step: 0.02 };
export const CACHE_TOPK = 3;
export const KB_TOPK = 5;
export const CACHE_TTL_DAYS = 30;
export const CACHE_MAX_ENTRIES = 1500;
export const KB_MAX_CHUNKS = 800;

// Fair-use caps per visitor per day (protect the free quotas).
export const DAILY_QUESTIONS_PER_VISITOR = 40;
export const DAILY_VOICE_SECONDS_PER_VISITOR = 600;
