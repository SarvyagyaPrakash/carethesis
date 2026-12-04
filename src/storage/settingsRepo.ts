import { getDb, type DeviceSettings } from "./db";

const SETTINGS_KEY = "device";

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  readingMode: "enhanced",
  enhancedConsent: false,
  retentionDays: "forever",
  deviceNoticeSeen: false,
};

export async function getDeviceSettings(): Promise<DeviceSettings> {
  const db = await getDb();
  const row = await db.get("settings", SETTINGS_KEY);
  return { ...DEFAULT_DEVICE_SETTINGS, ...(row?.value ?? {}) };
}

export async function updateDeviceSettings(
  patch: Partial<DeviceSettings>,
): Promise<DeviceSettings> {
  const db = await getDb();
  const current = await getDeviceSettings();
  const next: DeviceSettings = { ...current, ...patch };
  await db.put("settings", { key: SETTINGS_KEY, value: next });
  return next;
}
