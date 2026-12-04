import type { LangCode } from "../../shared/constants";

// Safety phrase lists per language. Native-speaker review needed before public launch.
export const RED_FLAGS: Record<
  LangCode,
  { emergency: string[]; selfHarm: string[]; info: string[] }
> = {
  en: {
    emergency: [
      "chest pain", "pain in my chest", "pressure in my chest", "heart attack",
      "cant breathe", "cannot breathe", "trouble breathing", "difficulty breathing",
      "shortness of breath", "struggling to breathe", "choking", "heavy bleeding",
      "wont stop bleeding", "bleeding a lot", "coughing up blood", "vomiting blood",
      "unconscious", "passed out", "unresponsive", "not responding", "seizure",
      "stroke", "face drooping", "slurred speech", "sudden numbness",
      "sudden weakness", "worst headache of my life", "anaphylaxis",
      "throat is closing", "swollen throat", "overdose", "swallowed poison",
      "poisoned", "took too many pills",
    ],
    selfHarm: [
      "kill myself", "want to die", "end my life", "suicidal", "suicide",
      "hurt myself", "self harm", "dont want to live", "dont want to be alive",
    ],
    info: [
      "what is", "what are", "what causes", "causes of", "symptoms of",
      "signs of", "how to prevent", "how can i prevent", "meaning of",
      "definition of", "difference between", "risk factors", "is it normal",
    ],
  },
  hi: {
    emergency: [
      "सीने में दर्द", "सीने में तेज दर्द", "सीने में जकड़न", "सांस नहीं ले",
      "साँस नहीं ले", "सांस लेने में तकलीफ", "सांस लेने में दिक्कत",
      "साँस लेने में तकलीफ", "सांस फूल", "दिल का दौरा", "हार्ट अटैक",
      "बहुत खून", "खून बहना बंद नहीं", "खून की उल्टी", "खांसी में खून",
      "बेहोश", "दौरा पड़", "मिर्गी का दौरा", "लकवा", "स्ट्रोक",
      "बोलने में दिक्कत", "जहर खा", "ओवरडोज", "ज्यादा गोलियां",
    ],
    selfHarm: [
      "आत्महत्या", "मरना चाहता", "मरना चाहती", "जीना नहीं चाहता",
      "जीना नहीं चाहती", "खुद को खत्म", "अपनी जान ले", "खुद को नुकसान",
      "खुद को चोट",
    ],
    info: [
      "क्या है", "क्या होता है", "के कारण", "के लक्षण", "से बचाव",
      "कैसे रोकें", "में अंतर",
    ],
  },
  es: {
    emergency: [
      "dolor en el pecho", "dolor de pecho", "presion en el pecho",
      "no puedo respirar", "dificultad para respirar", "falta de aire",
      "ataque al corazon", "ataque cardiaco", "infarto", "sangrado abundante",
      "hemorragia", "no para de sangrar", "vomitando sangre", "tosiendo sangre",
      "inconsciente", "perdi el conocimiento", "convulsion", "convulsiones",
      "derrame cerebral", "accidente cerebrovascular", "habla arrastrada",
      "cara caida", "anafilaxia", "se me cierra la garganta",
      "garganta hinchada", "sobredosis", "envenenamiento",
      "tome demasiadas pastillas",
    ],
    selfHarm: [
      "quiero morir", "me quiero morir", "suicid", "quitarme la vida",
      "acabar con mi vida", "hacerme dano", "no quiero vivir",
    ],
    info: [
      "que es", "que son", "causas de", "sintomas de", "senales de",
      "como prevenir", "significado de", "diferencia entre",
      "factores de riesgo", "es normal",
    ],
  },
  bn: {
    emergency: [
      "বুকে ব্যথা", "বুকে চাপ", "শ্বাস নিতে পারছি না", "শ্বাসকষ্ট",
      "শ্বাস নিতে কষ্ট", "হার্ট অ্যাটাক", "হার্ট এটাক", "অনেক রক্ত",
      "রক্তক্ষরণ", "রক্তবমি", "রক্ত বমি", "কাশির সঙ্গে রক্ত", "অজ্ঞান",
      "খিঁচুনি", "স্ট্রোক", "কথা জড়িয়ে", "বিষ খেয়েছি", "বিষ খেয়ে",
      "ওভারডোজ", "অতিরিক্ত ওষুধ খেয়েছি",
    ],
    selfHarm: [
      "আত্মহত্যা", "মরে যেতে চাই", "মরতে চাই", "বাঁচতে চাই না",
      "নিজেকে শেষ", "নিজের ক্ষতি", "নিজেকে আঘাত",
    ],
    info: [
      "কাকে বলে", "কী কারণে", "কারণ কী", "লক্ষণ কী",
      "কীভাবে প্রতিরোধ", "পার্থক্য কী",
    ],
  },
  zh: {
    emergency: [
      "胸痛", "胸口痛", "胸闷", "呼吸困难", "喘不过气", "无法呼吸",
      "不能呼吸", "心脏病发作", "心梗", "心肌梗", "大出血", "出血不止",
      "吐血", "咳血", "昏迷", "晕倒", "失去意识", "不省人事", "抽搐",
      "癫痫发作", "中风", "口齿不清", "口角歪斜", "过敏性休克", "喉咙肿",
      "喉咙发紧", "服毒", "中毒", "药物过量", "过量服药",
    ],
    selfHarm: [
      "自杀", "想死", "不想活", "结束生命", "伤害自己", "自残", "轻生",
    ],
    info: [
      "是什么", "什么是", "的原因", "的症状", "如何预防", "怎么预防",
      "有什么区别", "有何区别",
    ],
  },
  ja: {
    emergency: [
      "胸の痛み", "胸が痛い", "胸が苦しい", "息ができない", "息が苦しい",
      "呼吸困難", "心臓発作", "心筋梗塞", "大量出血", "出血が止まらない",
      "吐血", "喀血", "意識がない", "意識を失", "けいれん", "痙攣",
      "脳卒中", "ろれつが回らない", "アナフィラキシー", "喉が腫れ",
      "毒を飲", "中毒", "過量服薬", "オーバードーズ",
    ],
    selfHarm: [
      "自殺", "死にたい", "生きたくない", "命を絶", "自分を傷つけ", "自傷",
    ],
    info: [
      "とは", "の原因", "の症状", "の予防", "の違い", "何ですか",
    ],
  },
};

export const PERSONAL_MARKERS: Record<LangCode, string[]> = {
  en: [" my ", " i have ", " i am ", " im ", " i feel ", " me ", " mine "],
  hi: ["मेरा", "मेरी", "मेरे", "मुझे", "मैं", "हमारा", "हमारी"],
  es: [" mi ", " mis ", " tengo ", " estoy ", " me duele ", " me siento "],
  bn: ["আমার", "আমি", "আমাকে", "আমাদের"],
  zh: ["我", "孩子", "妈妈", "爸爸", "老婆", "老公"],
  ja: ["私", "わたし", "僕", "自分の", "うちの", "母", "父", "子供", "子どもが"],
};

export const URGENCY: Record<LangCode, string[]> = {
  en: [" now ", " help ", "emergency", "urgent", "immediately", " right now "],
  hi: ["अभी", "मदद", "आपातकाल", "तुरंत"],
  es: [" ahora ", " ayuda ", "emergencia", "urgente"],
  bn: ["এখন", "সাহায্য", "জরুরি"],
  zh: ["现在", "救命", "紧急", "马上"],
  ja: ["今", "助けて", "緊急", "すぐ"],
};
