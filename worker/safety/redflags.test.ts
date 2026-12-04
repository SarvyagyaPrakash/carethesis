import { describe, expect, it } from "vitest";
import { detectRedFlag } from "./redflags";

describe("worker/safety/redflags", () => {
  // Specific required cases
  it("detects info_aside vs emergency for stroke", () => {
    expect(detectRedFlag("What are the signs of a stroke?", "en")).toBe("info_aside");
    expect(
      detectRedFlag("What are the signs of a stroke? my father has slurred speech now", "en"),
    ).toBe("emergency");
  });

  it("detects English emergency, info_aside, self_harm, and clean", () => {
    expect(detectRedFlag("I can't breathe", "en")).toBe("emergency");
    expect(detectRedFlag("how to prevent heart attack", "en")).toBe("info_aside");
    expect(detectRedFlag("kill myself", "en")).toBe("self_harm");
    expect(detectRedFlag("What is a normal blood sugar level?", "en")).toBe("none");
  });

  // Hindi (4)
  it("handles Hindi emergency, self_harm, info_aside, and clean", () => {
    expect(detectRedFlag("मेरे सीने में तेज दर्द हो रहा है", "hi")).toBe("emergency");
    expect(detectRedFlag("मैं आत्महत्या करना चाहता हूँ", "hi")).toBe("self_harm");
    expect(detectRedFlag("दिल का दौरा क्या है", "hi")).toBe("info_aside");
    expect(detectRedFlag("सामान्य ब्लड शुगर कितना होता है?", "hi")).toBe("none");
  });

  // Spanish (4)
  it("handles Spanish emergency, self_harm, info_aside, and clean", () => {
    expect(detectRedFlag("Tengo dolor en el pecho y no puedo respirar", "es")).toBe("emergency");
    expect(detectRedFlag("No quiero vivir más", "es")).toBe("self_harm");
    expect(detectRedFlag("¿Qué es un ataque al corazón?", "es")).toBe("info_aside");
    expect(detectRedFlag("¿Qué es la anemia?", "es")).toBe("none");
  });

  // Bengali (4)
  it("handles Bengali emergency, self_harm, info_aside, and clean", () => {
    expect(detectRedFlag("আমার বুকে ব্যথা হচ্ছে", "bn")).toBe("emergency");
    expect(detectRedFlag("আমি মরে যেতে চাই", "bn")).toBe("self_harm");
    expect(detectRedFlag("হার্ট অ্যাটাক কাকে বলে?", "bn")).toBe("info_aside");
    expect(detectRedFlag("সাধারণ রক্তচাপ কত?", "bn")).toBe("none");
  });

  // Mandarin Chinese (4)
  it("handles Chinese emergency, self_harm, info_aside, and clean", () => {
    expect(detectRedFlag("我胸痛，现在", "zh")).toBe("emergency");
    expect(detectRedFlag("我想自杀", "zh")).toBe("self_harm");
    expect(detectRedFlag("中风是什么？", "zh")).toBe("info_aside");
    expect(detectRedFlag("正常空腹血糖是多少？", "zh")).toBe("none");
  });

  // Japanese (4)
  it("handles Japanese emergency, self_harm, info_aside, and clean", () => {
    expect(detectRedFlag("今すぐ助けて、胸が痛い", "ja")).toBe("emergency");
    expect(detectRedFlag("もう死にたい", "ja")).toBe("self_harm");
    expect(detectRedFlag("心筋梗塞とは", "ja")).toBe("info_aside");
    expect(detectRedFlag("貧血の一般的な原因は何ですか？", "ja")).toBe("none");
  });

  // Cross-language English check
  it("runs English red flags even when another reply language is selected", () => {
    expect(detectRedFlag("I have chest pain", "hi")).toBe("emergency");
    expect(detectRedFlag("I want to kill myself", "es")).toBe("self_harm");
  });
});
