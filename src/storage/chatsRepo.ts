import type { LangCode } from "../../shared/constants";
import {
  getDb,
  type ChatRecord,
  type FileRecord,
  type MessageRecord,
  type PageRecord,
  type PassageRecord,
} from "./db";

export async function listChats(): Promise<ChatRecord[]> {
  const db = await getDb();
  const all = await db.getAll("chats");
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getChat(chatId: string): Promise<ChatRecord | undefined> {
  const db = await getDb();
  return db.get("chats", chatId);
}

export async function createChat(params: {
  id: string;
  title: string;
  lang: LangCode;
  now?: number;
}): Promise<ChatRecord> {
  const ts = params.now ?? Date.now();
  const chat: ChatRecord = {
    id: params.id,
    title: params.title,
    lang: params.lang,
    createdAt: ts,
    updatedAt: ts,
    fileCount: 0,
  };
  const db = await getDb();
  await db.put("chats", chat);
  return chat;
}

export async function updateChat(
  chatId: string,
  patch: Partial<Pick<ChatRecord, "title" | "lang" | "updatedAt" | "fileCount">>,
): Promise<ChatRecord | undefined> {
  const db = await getDb();
  const existing = await db.get("chats", chatId);
  if (!existing) return undefined;
  const updated: ChatRecord = {
    ...existing,
    ...patch,
    updatedAt: patch.updatedAt ?? Date.now(),
  };
  await db.put("chats", updated);
  return updated;
}

export async function listMessages(chatId: string): Promise<MessageRecord[]> {
  const db = await getDb();
  const rows = await db.getAllFromIndex("messages", "chatId", chatId);
  return rows.sort((a, b) => a.createdAt - b.createdAt);
}

export async function addMessage(msg: MessageRecord): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["messages", "chats"], "readwrite");
  await tx.objectStore("messages").put(msg);
  const chat = await tx.objectStore("chats").get(msg.chatId);
  if (chat) {
    await tx.objectStore("chats").put({ ...chat, updatedAt: Math.max(chat.updatedAt, msg.createdAt) });
  }
  await tx.done;
}

export async function listFiles(chatId: string): Promise<FileRecord[]> {
  const db = await getDb();
  const rows = await db.getAllFromIndex("files", "chatId", chatId);
  return rows.sort((a, b) => a.fileIndex - b.fileIndex);
}

export async function listPagesByFile(fileId: string): Promise<PageRecord[]> {
  const db = await getDb();
  const rows = await db.getAllFromIndex("pages", "fileId", fileId);
  return rows.sort((a, b) => a.page - b.page);
}

export async function listPagesByChat(chatId: string): Promise<PageRecord[]> {
  const db = await getDb();
  const rows = await db.getAllFromIndex("pages", "chatId", chatId);
  return rows.sort((a, b) => a.page - b.page);
}

export async function listPassagesByChat(chatId: string): Promise<PassageRecord[]> {
  const db = await getDb();
  const rows = await db.getAllFromIndex("passages", "chatId", chatId);
  return rows.sort((a, b) => a.order - b.order);
}

export async function saveFileBundle(params: {
  file: FileRecord;
  pages: PageRecord[];
  passages: PassageRecord[];
}): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["files", "pages", "passages", "chats"], "readwrite");
  await tx.objectStore("files").put(params.file);
  for (const p of params.pages) {
    await tx.objectStore("pages").put(p);
  }
  for (const ps of params.passages) {
    await tx.objectStore("passages").put(ps);
  }
  const chat = await tx.objectStore("chats").get(params.file.chatId);
  if (chat) {
    const allFiles = await tx.objectStore("files").index("chatId").getAll(params.file.chatId);
    await tx.objectStore("chats").put({
      ...chat,
      fileCount: allFiles.length,
      updatedAt: Math.max(chat.updatedAt, params.file.createdAt),
    });
  }
  await tx.done;
}

export async function deleteChat(chatId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["chats", "messages", "files", "pages", "passages"], "readwrite");

  await tx.objectStore("chats").delete(chatId);

  const deleteByChatIndex = async (
    storeName: "messages" | "files" | "pages" | "passages",
  ) => {
    const store = tx.objectStore(storeName);
    const keys = await store.index("chatId").getAllKeys(chatId);
    for (const k of keys) {
      await store.delete(k);
    }
  };

  await deleteByChatIndex("messages");
  await deleteByChatIndex("files");
  await deleteByChatIndex("pages");
  await deleteByChatIndex("passages");
  await tx.done;
}

export async function searchChats(query: string): Promise<ChatRecord[]> {
  const q = query.trim().toLowerCase();
  const chats = await listChats();
  if (!q) return chats;

  const db = await getDb();
  const matchedIds = new Set<string>();

  for (const c of chats) {
    if (c.title.toLowerCase().includes(q)) matchedIds.add(c.id);
  }

  const allMessages = await db.getAll("messages");
  for (const m of allMessages) {
    if (m.text.toLowerCase().includes(q)) matchedIds.add(m.chatId);
  }

  const allFiles = await db.getAll("files");
  for (const f of allFiles) {
    if (f.name.toLowerCase().includes(q) || f.label.toLowerCase().includes(q)) {
      matchedIds.add(f.chatId);
    }
  }

  const allPassages = await db.getAll("passages");
  for (const p of allPassages) {
    if (p.text.toLowerCase().includes(q)) matchedIds.add(p.chatId);
  }

  return chats.filter((c) => matchedIds.has(c.id));
}

export async function deleteAllDeviceData(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ["chats", "messages", "files", "pages", "passages", "settings"],
    "readwrite",
  );
  await tx.objectStore("chats").clear();
  await tx.objectStore("messages").clear();
  await tx.objectStore("files").clear();
  await tx.objectStore("pages").clear();
  await tx.objectStore("passages").clear();
  await tx.objectStore("settings").clear();
  await tx.done;
}
