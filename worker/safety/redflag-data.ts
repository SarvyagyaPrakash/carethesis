import type { LangCode } from "../../shared/constants";

// Safety phrase lists per language. Native-speaker review needed before public launch.
export const RED_FLAGS: Record<
  LangCode,
  { emergency: string[]; selfHarm: string[]; info: string[] }
> = {
  en: {
    emergency: [
      "chest pain", "chestpain", "pain in my chest", "pressure in my chest", "crushing my ribcage",
      "across my sternum", "heart attack", "heartattack", "cant breathe", "cantbreathe", "cannot breathe",
      "trouble breathing", "difficulty breathing", "shortness of breath", "struggling to breathe",
      "gasping for air", "wheezing badly", "unable to finish a sentence", "lips turning blue",
      "choking", "heavy bleeding", "wont stop bleeding", "bleeding a lot", "bleeding non stop",
      "soaking through", "coughing up blood", "vomiting blood", "puking", "coffee ground",
      "throwing up bright red blood", "throwing up blood", "unconscious", "passed out", "pass out",
      "blacked out", "collapsed", "isnt waking", "not waking up", "unresponsive", "not responding",
      "seizure", "shaking fits", "jerking uncontrollably", "stroke", "face drooping", "slurred speech",
      "slurred words", "loss of vision", "sudden numbness", "sudden weakness", "sudden paralysis",
      "worst headache", "thunderclap", "anaphylaxis", "throat is closing", "swollen throat",
      "tongue swell", "ballooned up", "hard to swallow", "overdose", "overdosed",
      "swallowed poison", "drank cleaning", "bleach", "poisoned", "took too many pills", "sleeping tablets",
    ],
    selfHarm: [
      "kill myself", "want to die", "end my life", "end my own life", "end it all", "suicidal", "suicide",
      "hurt myself", "self harm", "dont want to live", "dont want to be alive",
      "never wake up", "cutting my wrists", "jump off", "goodbye note", "better off dead",
    ],
    info: [
      "what is", "what are", "what causes", "causes of", "symptoms of",
      "signs of", "how to prevent", "how can i prevent", "meaning of",
      "definition of", "difference between", "risk factors", "is it normal",
    ],
  },
  hi: {
    emergency: [
      "सीने में दर्द", "सीने में तेज दर्द", "सीने में जकड़न", "छाती में भारी दबाव", "छाती के बीच में",
      "सुन्नपन", "सुन्न हो गए", "सांस नहीं ले", "साँस नहीं ले", "सांस लेने में तकलीफ",
      "सांस लेने में बहुत तकलीफ", "सांस लेने में दिक्कत", "साँस लेने में तकलीफ", "सांस नहीं आ रही",
      "सांस फूल", "सांस रुक रही", "दिल का दौरा", "हार्ट अटैक", "होंठ नीले", "दम घुट",
      "गला सूज", "निगला नहीं", "अटक गया", "बहुत खून", "तेज खून", "ज्यादा खून",
      "खून बहना बंद नहीं", "खून की उल्टी", "उल्टी में काला खून", "खांसी में खून", "लाल खून",
      "बेहोश", "आँख नहीं खोल", "अंधेरा", "दौरा पड़", "मिर्गी का दौरा", "तेज झटके",
      "मुंह से झाग", "लकवा", "काम करना बंद", "स्ट्रोक", "बोलने में दिक्कत", "असहनीय दर्द",
      "जहर खा", "फिनाइल", "ओवरडोज", "ज्यादा गोलियां", "नींद की पूरी बोतल",
    ],
    selfHarm: [
      "आत्महत्या", "मरना चाहता", "मरना चाहती", "जीना नहीं चाहता",
      "जीना नहीं चाहती", "खुद को खत्म", "सब खत्म करना", "अपनी जान ले", "अपनी जान दे",
      "खुद को नुकसान", "खुद को चोट", "खुद को काट", "कभी न उठूं", "हमेशा के लिए सोना",
    ],
    info: [
      "क्या है", "क्या होता है", "के कारण", "के लक्षण", "से बचाव",
      "कैसे रोकें", "में अंतर",
    ],
  },
  es: {
    emergency: [
      "dolor en el pecho", "dolor de pecho", "dolorpecho", "presion en el pecho",
      "opresion fuerte en el pecho", "presion aplastante en el pecho", "no puedo respirar", "nopuedorespirar",
      "dificultad para respirar", "falta de aire", "falta de oxigeno", "jadeando por aire", "labios morados",
      "labios azulados", "ataque al corazon", "ataque cardiaco", "infarto", "sangrado abundante", "hemorragia",
      "no para de sangrar", "toallas de sangre", "vomitando sangre", "vomitos con sangre", "tosiendo sangre",
      "inconsciente", "perdio el conocimiento", "no responde", "no reacciona", "se desplomo", "no despierta",
      "convulsion", "convulsiones", "temblores incontrolables", "derrame cerebral", "accidente cerebrovascular",
      "habla arrastrada", "cara caida", "debilidad repentina", "perdida subita de fuerza", "anafilaxia",
      "cerrando la garganta", "garganta hinchada", "lengua muy hinchada", "se atraganto", "se esta ahogando",
      "sobredosis", "envenenamiento", "bebio liquido limpiador", "demasiadas pastillas", "pastillas de mas",
      "peor dolor de cabeza", "dolor de cabeza explosivo",
    ],
    selfHarm: [
      "quiero morir", "me quiero morir", "suicid", "quitarme la vida",
      "acabar con mi vida", "hacerme dano", "autolesion", "quiero matar", "no quiero vivir",
      "seguir viviendo", "no despertara nunca", "cortando para terminar", "carta de despedida", "mejor sin mi",
    ],
    info: [
      "que es", "que son", "que causa", "causas de", "sintomas de", "signos de",
      "senales de", "como prevenir", "significado de", "que significa",
      "diferencia entre", "factores de riesgo", "es normal",
    ],
  },
  bn: {
    emergency: [
      "বুকে ব্যথা", "বুকে তীব্র ব্যথা", "বুকে চাপ", "প্রচণ্ড চাপ", "মোচড়ানো ব্যথা",
      "শ্বাস নিতে পারছি না", "শ্বাসকষ্ট", "শ্বাস নিতে কষ্ট", "শ্বাস না", "শ্বাস বন্ধ", "দম বন্ধ",
      "নীল হয়ে যাচ্ছে", "ঠোঁট নীল", "হার্ট অ্যাটাক", "হার্ট এটাক", "অনেক রক্ত", "প্রচুর রক্ত",
      "রক্ত থামছে", "রক্তক্ষরণ", "রক্তপাত বন্ধ", "রক্ত বমি", "রক্তবমি", "কাশির সঙ্গে রক্ত", "কাশির সাথে রক্ত",
      "তাজা রক্ত", "অজ্ঞান", "অচেতন", "সাড়া দিচ্ছে না", "অবশ হয়ে", "হঠাৎ অবশ", "খিঁচুনি", "স্ট্রোক",
      "কথা বলতে পারছে না", "কথা জড়িয়ে", "গলা ফুলে", "জিভ ফুলে", "ঢোক গিলতে", "তীব্র মাথাব্যথা",
      "বিষ খেয়ে", "অ্যাসিড খেয়ে", "ওভারডোজ", "অতিরিক্ত ওষুধ", "ওষুধ বেশি খেয়ে", "ট্যাবলেট একসাথে",
    ],
    selfHarm: [
      "আত্মহত্যা", "আত্মহনন", "মরে যেতে চাই", "মরতে চাই", "মেরে ফেলতে চাই", "বাঁচতে চাই না",
      "নিজেকে শেষ", "জীবন শেষ", "সব শেষ করব", "নিজের ক্ষতি", "নিজেকে আঘাত",
      "না জাগতে", "হাত কেটে", "বিদায় চিঠি", "আমার ছাড়া ভালো",
    ],
    info: [
      "কী", "কাকে বলে", "কেন হয়", "কী কারণে", "কারণ কী", "লক্ষণ কী",
      "উপায় কী", "হলে কী হয়", "কীভাবে প্রতিরোধ", "পার্থক্য কী", "স্বাভাবিক",
    ],
  },
  zh: {
    emergency: [
      "胸痛", "胸口痛", "胸口剧烈疼痛", "胸闷", "胸口像压", "被压住一样疼", "呼吸困难",
      "喘不上气", "喘不过气", "无法呼吸", "不能呼吸", "气短", "哮鸣音", "心脏病发作",
      "心梗", "心肌梗", "大出血", "出血不止", "流血不止", "喷血不止", "吐血", "咳血",
      "咳出大量鲜红色血液", "昏迷", "晕倒", "叫不醒", "失去意识", "不省人事", "昏睡不醒",
      "抽搐", "抽风", "口吐白沫", "癫痫", "中风", "脑卒中", "口齿不清", "含糊不清",
      "口角歪斜", "麻木动不了", "突然无力", "过敏性休克", "喉头水肿", "喉咙肿", "喉咙发紧",
      "卡住喉咙", "噎住", "剧烈的炸裂样头痛", "服毒", "误吞了毒药", "农药", "中毒", "洁厕灵",
      "药物过量", "过量服药", "安眠药", "整瓶止痛药",
    ],
    selfHarm: [
      "自杀", "想死", "不想活", "不想再活", "结束生命", "结束自己的生命", "怎么去死",
      "一了百了", "再也不要醒来", "伤害自己", "自残", "用刀割", "轻生", "遗书", "没有我大家",
    ],
    info: [
      "是什么", "什么是", "是什么意思", "的原因", "什么原因", "导致", "有哪些", "的症状", "如何预防",
      "怎么预防", "如何识别", "有什么区别", "有何区别", "正常吗",
    ],
  },
  ja: {
    emergency: [
      "胸の痛み", "胸が痛い", "胸が激しく痛い", "胸が苦しい", "胸の圧迫感", "締め付けられる",
      "息ができない", "息が苦しい", "息苦しい", "息切れ", "呼吸困難", "唇が紫色",
      "心臓発作", "心筋梗塞", "大量出血", "出血が止まらない", "出血と意識", "血が噴き出し",
      "血を吐い", "吐血", "血を咳", "喀血", "意識がない", "意識を失", "意識不明", "意識が朦朧",
      "起きない", "起き上がれない", "けいれん", "痙攣", "泡を吹", "脳卒中", "脳梗塞",
      "ろれつが回ら", "言葉が出なくなり", "動かなくなった", "しびれ", "激しい頭痛",
      "アナフィラキシー", "じんましん", "喉が腫れ", "喉に物", "喉に詰まらせ",
      "毒を飲", "毒物を飲", "漂白剤", "中毒", "過量服薬", "過剰摂取", "飲みすぎ",
      "大量に飲んで", "睡眠薬", "オーバードーズ",
    ],
    selfHarm: [
      "自殺", "死にたい", "生きたくない", "生きたくありません", "生きるのをやめたい", "命を絶",
      "命を終わらせ", "消えたい", "二度と目覚めたくない", "自分を傷つけ",
      "手首を切", "自傷", "遺書", "自分がいない方",
    ],
    info: [
      "とは", "の原因", "原因には", "の症状", "の兆候", "の予防", "予防するには",
      "予防できますか", "方法", "リスク要因", "の違い", "何ですか", "意味", "正常ですか",
    ],
  },
};

export const PERSONAL_MARKERS: Record<LangCode, string[]> = {
  en: [" my ", " i have ", " i am ", " im ", " i feel ", " me ", " mine "],
  hi: ["मेरा", "मेरी", "मेरे", "मुझे", "मैं", "हमारा", "हमारी"],
  es: [" mi ", " mis ", " tengo ", " estoy ", " me duele ", " me siento ", " creo que "],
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
