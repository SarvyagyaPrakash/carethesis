import { getDb } from "./db";
import { getDeviceSettings } from "./settingsRepo";

export interface DeviceExportPayload {
  version: 1;
  exportedAt: string;
  settings: Awaited<ReturnType<typeof getDeviceSettings>>;
  chats: Awaited<ReturnType<Awaited<ReturnType<typeof getDb>>["getAll"]>>;
  messages: Awaited<ReturnType<Awaited<ReturnType<typeof getDb>>["getAll"]>>;
  files: Awaited<ReturnType<Awaited<ReturnType<typeof getDb>>["getAll"]>>;
  passages: Awaited<ReturnType<Awaited<ReturnType<typeof getDb>>["getAll"]>>;
}

export async function exportAllDeviceDataJson(): Promise<string> {
  const db = await getDb();
  const [settings, chats, messages, files, passages] = await Promise.all([
    getDeviceSettings(),
    db.getAll("chats"),
    db.getAll("messages"),
    db.getAll("files"),
    db.getAll("passages"),
  ]);

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    chats,
    messages,
    files,
    passages: passages.map(({ vec: _vec, ...rest }) => rest),
  };

  return JSON.stringify(payload, null, 2);
}
