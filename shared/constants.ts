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
  "Your files and chats stay on this device in your browser. Only the short passages needed to answer your question are sent for processing.";
export const PRIVACY_DEVICE_LINE =
  "Device memory (IndexedDB) stores your chats, reports, and page images locally on this device only — never on our server.";
export const PRIVACY_READING_LINE =
  "Enhanced reading sends one page image at a time through our pass-through reader without storing or logging it; Private mode reads 100% on-device.";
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
export const CACHE_THRESHOLD_DEFAULT = 0.86;
export const CACHE_THRESHOLD_SWEEP = { min: 0.7, max: 0.98, step: 0.02 };
export const CACHE_TOPK = 3;
export const KB_TOPK = 5;
export const CACHE_TTL_DAYS = 30;
export const CACHE_MAX_ENTRIES = 1500;
export const KB_MAX_CHUNKS = 800;

// Fair-use caps per visitor per day (protect the free quotas).
export const DAILY_QUESTIONS_PER_VISITOR = 40;
export const DAILY_VOICE_SECONDS_PER_VISITOR = 600;

export const SELF_HARM_MESSAGE: Record<LangCode, string> = {
  en: "I'm really sorry you're going through this. You don't have to face it alone. If you might hurt yourself, please call your local emergency number now (112 in India) or reach out to someone you trust right away.",
  hi: "आप जिस दौर से गुज़र रहे हैं, उसके लिए मुझे सच में दुख है। आपको इसे अकेले नहीं झेलना है। अगर आप खुद को नुकसान पहुँचा सकते हैं, तो कृपया अभी अपने स्थानीय आपातकालीन नंबर पर कॉल करें (भारत में 112) या किसी भरोसेमंद व्यक्ति से तुरंत बात करें।",
  es: "Lamento mucho que estés pasando por esto. No tienes que enfrentarlo solo/a. Si podrías hacerte daño, llama ahora a tu número local de emergencias (112 en India) o habla de inmediato con alguien de confianza.",
  bn: "আপনি যে কঠিন সময় পার করছেন তার জন্য আমি সত্যিই দুঃখিত। আপনাকে একা এটা সামলাতে হবে না। নিজের ক্ষতি করার সম্ভাবনা থাকলে এখনই আপনার স্থানীয় জরুরি নম্বরে ফোন করুন (ভারতে 112) বা বিশ্বস্ত কারও সঙ্গে এখনই কথা বলুন।",
  zh: "听到你正在经历这些，我很难过。你不必独自面对。如果你可能会伤害自己，请立即拨打当地紧急电话（印度为112），或马上联系你信任的人。",
  ja: "つらい状況にいらっしゃることを、とても残念に思います。ひとりで抱え込まないでください。自分を傷つけてしまいそうな場合は、今すぐお住まいの地域の緊急電話番号（インドでは112）に連絡するか、信頼できる人にすぐ話してください。",
};
export const OFFTOPIC_MESSAGE: Record<LangCode, string> = {
  en: "I can only help with health and medical information. Please ask a health-related question.",
  hi: "यह सेवा केवल स्वास्थ्य और चिकित्सा संबंधी जानकारी के लिए है। कृपया स्वास्थ्य से जुड़ा प्रश्न पूछें।",
  es: "Solo puedo ayudar con información de salud y medicina. Haz una pregunta relacionada con la salud.",
  bn: "এই পরিষেবা শুধু স্বাস্থ্য ও চিকিৎসা সংক্রান্ত তথ্যের জন্য। অনুগ্রহ করে স্বাস্থ্যসংক্রান্ত প্রশ্ন করুন।",
  zh: "本服务仅提供健康与医疗相关信息。请提出与健康相关的问题。",
  ja: "このサービスは健康・医療に関する情報のみ対応しています。健康に関する質問をしてください。",
};
export const INSUFFICIENT_MESSAGE: Record<LangCode, string> = {
  en: "I couldn't find good support for this in my trusted sources, so I can't answer it reliably. Please visit a doctor.",
  hi: "मुझे अपने भरोसेमंद स्रोतों में इसके लिए पर्याप्त आधार नहीं मिला, इसलिए इसका भरोसेमंद उत्तर नहीं दिया जा सकता। कृपया किसी डॉक्टर से मिलें।",
  es: "No encontré un buen respaldo para esto en mis fuentes de confianza, así que no puedo responder con fiabilidad. Por favor, visita a un médico.",
  bn: "আমার নির্ভরযোগ্য উৎসে এর জন্য যথেষ্ট ভিত্তি পাইনি, তাই নিশ্চিতভাবে উত্তর দেওয়া সম্ভব নয়। অনুগ্রহ করে একজন ডাক্তারের কাছে যান।",
  zh: "我在可信来源中没有找到足够依据，因此无法给出可靠回答。请就医咨询。",
  ja: "信頼できる情報源に十分な根拠が見つからなかったため、確かな回答はできません。医師の診察を受けてください。",
};
export const NOTICE_TEXT = {
  judge_unavailable: "We couldn't double-check this answer right now, so it is shown as partly sure.",
  ocr_unclear: "The text in your file looked unclear, so please double-check the numbers yourself.",
  backup_model_used: "A backup AI model answered this because the main one was busy.",
  user_key_used: "This answer used your own API key.",
  answer_shortened: "We shortened this answer to fit the Quick Ask limit.",
  low_source_match: "Our sources only loosely match this question.",
  file_unreadable: "We couldn't read any text in your file. Please try a clearer photo.",
} as const;
export type NoticeCode = keyof typeof NOTICE_TEXT;
export const USER_KEY_MODELS = {
  groq: ["qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"],
  huggingface: ["openai/gpt-oss-120b:fastest", "openai/gpt-oss-20b:fastest"],
} as const;
export const INPUT_LIMITS = {
  questionMaxChars: 600,
  passagesMax: 16,
  passageMaxChars: 900,
  totalPassageChars: 9000,
  embedBatchMax: 8,
  embedTextMaxChars: 1200,
  audioMaxBytes: 2_000_000,
  audioMaxSeconds: 60,
  historyMaxItems: 6,
  historyItemMaxChars: 700,
  readImageMaxBytes: 1_500_000,
} as const;
export const SCORES = { kbMinScore: 0.45, lowSupportScore: 0.52 }; // measured at Stage 5.6 (offtopic=0.3328, min health top=0.6054)
export const MEAN_OCR_CONFIDENCE_MIN = 60;

export const READ_LIMITS = {
  maxPagesPerFile: 10,
  maxFilesPerChat: 5,
  maxLinesPerPage: 150,
  dailyReadPagesPerVisitor: 30,
} as const;
export const MAX_FILE_MB = 15;
export const PASSAGE_ID_REGEX = /^f\d{1,4}$/;
export const DEFAULT_GROQ_VISION_MODEL = "qwen/qwen3.8-27b";
export const DEFAULT_CF_VISION_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const NONHUMAN_MESSAGE: Record<LangCode, string> = {
  en: "This file appears to be for an animal, not a person. Carethesis only gives health information for people. Please ask a veterinarian.",
  hi: "यह फ़ाइल किसी जानवर की लगती है, मनुष्य की नहीं। Carethesis केवल मनुष्यों के लिए स्वास्थ्य जानकारी देता है। कृपया पशु चिकित्सक से पूछें।",
  es: "Este archivo parece ser de un animal, no de una persona. Carethesis solo ofrece información de salud para personas. Consulta a un veterinario.",
  bn: "এই ফাইলটি মনে হচ্ছে কোনো প্রাণীর, মানুষের নয়। Carethesis শুধু মানুষের স্বাস্থ্য তথ্য দেয়। অনুগ্রহ করে একজন পশুচিকিৎসকের সঙ্গে কথা বলুন।",
  zh: "此文件似乎属于动物，而非人类。Carethesis 仅提供针对人类的健康信息。请咨询兽医。",
  ja: "このファイルは人間ではなく動物のものと思われます。Carethesis は人間向けの健康情報のみ提供します。獣医師にご相談ください。",
};
