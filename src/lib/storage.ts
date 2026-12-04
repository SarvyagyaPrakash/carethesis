import { DEFAULT_LANG, LANGUAGES, USER_KEY_MODELS, type LangCode } from "../../shared/constants";

export type UserKeyProvider = keyof typeof USER_KEY_MODELS;

export interface StoredUserKey {
  provider: UserKeyProvider;
  key: string;
  model: string;
}

const VALID_LANGS = new Set<string>(LANGUAGES.map((l) => l.code));

export function getWelcomeSeen(): boolean {
  try {
    return localStorage.getItem("carethesis.welcomeSeen") === "1";
  } catch {
    return false;
  }
}

export function setWelcomeSeen(): void {
  try {
    localStorage.setItem("carethesis.welcomeSeen", "1");
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedLang(): LangCode {
  try {
    const val = localStorage.getItem("carethesis.lang");
    if (val && VALID_LANGS.has(val)) return val as LangCode;
  } catch {
    // Ignore
  }
  return DEFAULT_LANG;
}

export function setSavedLang(lang: LangCode): void {
  try {
    localStorage.setItem("carethesis.lang", lang);
  } catch {
    // Ignore
  }
}

export function getUserKey(): StoredUserKey | null {
  try {
    const raw = sessionStorage.getItem("carethesis.userKey");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredUserKey>;
    if (
      (parsed.provider === "groq" || parsed.provider === "huggingface") &&
      typeof parsed.key === "string" &&
      parsed.key.trim().length > 0 &&
      typeof parsed.model === "string"
    ) {
      return { provider: parsed.provider, key: parsed.key.trim(), model: parsed.model };
    }
  } catch {
    // Ignore
  }
  return null;
}

export function setUserKey(value: StoredUserKey | null): void {
  try {
    if (!value) {
      sessionStorage.removeItem("carethesis.userKey");
    } else {
      sessionStorage.setItem("carethesis.userKey", JSON.stringify(value));
    }
  } catch {
    // Ignore
  }
}

export function getAdminToken(): string {
  try {
    return sessionStorage.getItem("carethesis.adminToken") ?? "";
  } catch {
    return "";
  }
}

export function setAdminToken(token: string): void {
  try {
    if (!token) {
      sessionStorage.removeItem("carethesis.adminToken");
    } else {
      sessionStorage.setItem("carethesis.adminToken", token);
    }
  } catch {
    // Ignore
  }
}
