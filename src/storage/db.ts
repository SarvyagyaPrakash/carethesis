import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { LabelId, LangCode, NoticeCode } from "../../shared/constants";
import type { AnswerKind, ReadLine, SourceRef } from "../../shared/types";

export const DB_NAME = "carethesis-device";
export const DB_VERSION = 1;

export type RetentionDays = "forever" | 90 | 30;
export type ReadingMode = "enhanced" | "private";

export interface DeviceSettings {
  readingMode: ReadingMode;
  enhancedConsent: boolean;
  retentionDays: RetentionDays;
  deviceNoticeSeen: boolean;
}

export interface ChatRecord {
  id: string;
  title: string;
  lang: LangCode;
  createdAt: number;
  updatedAt: number;
  fileCount: number;
}

export interface MessageTechInfo {
  hasFile: boolean;
  passageCount: number;
  passageIds: string[];
  historyLength: number;
  origin: string | null;
  similarity?: number;
  judge: string;
  latencyMs: number;
  usedUserKey: boolean;
  usedBackupModel: boolean;
}

export interface MessageRecord {
  id: string;
  chatId: string;
  role: "user" | "assistant";
  text: string;
  createdAt: number;
  kind?: AnswerKind;
  doctorLine?: string;
  emergencyNote?: string;
  label?: LabelId;
  sources?: SourceRef[];
  notices?: NoticeCode[];
  tech?: MessageTechInfo;
}

export interface FileRecord {
  id: string;
  chatId: string;
  fileIndex: number;
  label: string;
  name: string;
  mime: string;
  sizeBytes: number;
  pageCount: number;
  legibility: "good" | "fair" | "poor";
  readingMode: ReadingMode;
  patientSpecies: "human" | "non-human" | "unknown";
  createdAt: number;
}

export interface PageRecord {
  id: string;
  chatId: string;
  fileId: string;
  page: number;
  blob: Blob | null;
  width: number;
  height: number;
  lines: ReadLine[];
  text: string;
}

export interface PassageRecord {
  id: string;
  passageId: string;
  chatId: string;
  fileId: string;
  fileLabel: string;
  page: number;
  order: number;
  text: string;
  boxes: [number, number, number, number][];
  vec?: number[];
}

interface CarethesisDbSchema extends DBSchema {
  chats: {
    key: string;
    value: ChatRecord;
    indexes: { updatedAt: number };
  };
  messages: {
    key: string;
    value: MessageRecord;
    indexes: { chatId: string };
  };
  files: {
    key: string;
    value: FileRecord;
    indexes: { chatId: string };
  };
  pages: {
    key: string;
    value: PageRecord;
    indexes: { chatId: string; fileId: string };
  };
  passages: {
    key: string;
    value: PassageRecord;
    indexes: { chatId: string; fileId: string };
  };
  settings: {
    key: string;
    value: { key: string; value: DeviceSettings };
  };
}

let dbPromise: Promise<IDBPDatabase<CarethesisDbSchema>> | null = null;

export function getDb(): Promise<IDBPDatabase<CarethesisDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<CarethesisDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("chats")) {
          const chats = db.createObjectStore("chats", { keyPath: "id" });
          chats.createIndex("updatedAt", "updatedAt");
        }
        if (!db.objectStoreNames.contains("messages")) {
          const messages = db.createObjectStore("messages", { keyPath: "id" });
          messages.createIndex("chatId", "chatId");
        }
        if (!db.objectStoreNames.contains("files")) {
          const files = db.createObjectStore("files", { keyPath: "id" });
          files.createIndex("chatId", "chatId");
        }
        if (!db.objectStoreNames.contains("pages")) {
          const pages = db.createObjectStore("pages", { keyPath: "id" });
          pages.createIndex("chatId", "chatId");
          pages.createIndex("fileId", "fileId");
        }
        if (!db.objectStoreNames.contains("passages")) {
          const passages = db.createObjectStore("passages", { keyPath: "id" });
          passages.createIndex("chatId", "chatId");
          passages.createIndex("fileId", "fileId");
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
      },
    });
  }
  return dbPromise;
}

export async function closeDb(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise;
  db.close();
  dbPromise = null;
}
