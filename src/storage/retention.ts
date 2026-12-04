import { deleteChat, listChats } from "./chatsRepo";
import { getDb, type RetentionDays } from "./db";

const DAY_MS = 86_400_000;

export async function pruneExpiredChats(
  retentionDays: RetentionDays,
  now = Date.now(),
): Promise<number> {
  if (retentionDays === "forever") return 0;
  const cutoff = now - retentionDays * DAY_MS;
  const chats = await listChats();
  let deleted = 0;
  for (const chat of chats) {
    if (chat.updatedAt < cutoff) {
      await deleteChat(chat.id);
      deleted++;
    }
  }
  return deleted;
}

export interface StorageUsageSummary {
  usedBytes: number;
  quotaBytes: number | null;
  chatCount: number;
  fileCount: number;
}

export async function getStorageUsageSummary(): Promise<StorageUsageSummary> {
  const db = await getDb();
  const [chats, files] = await Promise.all([db.getAll("chats"), db.getAll("files")]);

  let usedBytes = 0;
  let quotaBytes: number | null = null;

  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      usedBytes = est.usage ?? 0;
      quotaBytes = est.quota ?? null;
    } catch {
      // Ignore browser estimate errors and fall back to page blob sum below.
    }
  }

  if (usedBytes === 0) {
    const pages = await db.getAll("pages");
    for (const p of pages) {
      usedBytes += p.blob ? p.blob.size : 0;
      usedBytes += p.text.length * 2;
    }
  }

  return {
    usedBytes,
    quotaBytes,
    chatCount: chats.length,
    fileCount: files.length,
  };
}
