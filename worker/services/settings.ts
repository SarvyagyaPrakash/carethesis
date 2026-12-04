import { CACHE_THRESHOLD_DEFAULT, LANGUAGES, type LangCode } from "../../shared/constants";

const VALID_LANGS = new Set<string>(LANGUAGES.map((l) => l.code));

export interface RuntimeSettings {
  hitSampleRate: number;
  globalThreshold: number;
  perLangThresholds: Partial<Record<LangCode, number>>;
  cacheLangs: Set<LangCode>;
  raw: Record<string, string>;
}

let cachedSettings: { expiresAt: number; data: RuntimeSettings } | null = null;

export function invalidateRuntimeSettingsCache(): void {
  cachedSettings = null;
}

export function isAllowedSettingKey(key: string): boolean {
  if (key === "hit_sample_rate" || key === "cache_threshold" || key === "cache_langs") {
    return true;
  }
  if (key.startsWith("cache_threshold_")) {
    const lang = key.slice("cache_threshold_".length);
    return VALID_LANGS.has(lang);
  }
  return false;
}

export function validateSettingValue(
  key: string,
  value: string,
): { ok: true; value: string } | { ok: false; message: string } {
  if (!isAllowedSettingKey(key)) {
    return { ok: false, message: `Setting key '${key}' is not allowed` };
  }
  const trimmed = value.trim();
  if (key === "hit_sample_rate") {
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0 || n > 1) {
      return { ok: false, message: "hit_sample_rate must be between 0 and 1" };
    }
    return { ok: true, value: String(n) };
  }
  if (key === "cache_threshold" || key.startsWith("cache_threshold_")) {
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0.5 || n > 0.99) {
      return { ok: false, message: `${key} must be between 0.5 and 0.99` };
    }
    return { ok: true, value: String(n) };
  }
  if (key === "cache_langs") {
    if (!trimmed || trimmed === "none") {
      return { ok: true, value: "" };
    }
    const parts = trimmed
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const p of parts) {
      if (!VALID_LANGS.has(p)) {
        return { ok: false, message: `Invalid language code '${p}' in cache_langs` };
      }
    }
    return { ok: true, value: Array.from(new Set(parts)).join(",") };
  }
  return { ok: false, message: "Invalid setting" };
}

export async function getRuntimeSettings(env: Env): Promise<RuntimeSettings> {
  if (cachedSettings && Date.now() < cachedSettings.expiresAt) {
    return cachedSettings.data;
  }

  const raw: Record<string, string> = {};
  if (env.DB) {
    try {
      const rows = await env.DB.prepare("SELECT key, value FROM app_settings").all<{
        key: string;
        value: string;
      }>();
      for (const r of rows.results) {
        raw[r.key] = r.value;
      }
    } catch {
      // Fall back to defaults on DB error.
    }
  }

  const hitSampleRate =
    raw.hit_sample_rate !== undefined && Number.isFinite(Number(raw.hit_sample_rate))
      ? Math.max(0, Math.min(1, Number(raw.hit_sample_rate)))
      : 0.15;

  const globalThreshold =
    raw.cache_threshold !== undefined && Number.isFinite(Number(raw.cache_threshold))
      ? Number(raw.cache_threshold)
      : CACHE_THRESHOLD_DEFAULT;

  const perLangThresholds: Partial<Record<LangCode, number>> = {};
  for (const l of LANGUAGES) {
    const v = raw[`cache_threshold_${l.code}`];
    if (v !== undefined && Number.isFinite(Number(v))) {
      perLangThresholds[l.code] = Number(v);
    }
  }

  const cacheLangs = new Set<LangCode>();
  if (raw.cache_langs !== undefined) {
    for (const part of raw.cache_langs.split(",")) {
      const c = part.trim() as LangCode;
      if (VALID_LANGS.has(c)) cacheLangs.add(c);
    }
  } else {
    for (const l of LANGUAGES) cacheLangs.add(l.code);
  }

  const data: RuntimeSettings = {
    hitSampleRate,
    globalThreshold,
    perLangThresholds,
    cacheLangs,
    raw,
  };
  cachedSettings = { expiresAt: Date.now() + 30_000, data };
  return data;
}

export function getThresholdForLang(settings: RuntimeSettings, lang: LangCode): number {
  return settings.perLangThresholds[lang] ?? settings.globalThreshold;
}
