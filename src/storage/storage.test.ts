import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addMessage,
  createChat,
  deleteAllDeviceData,
  deleteChat,
  listChats,
  listFiles,
  listMessages,
  listPagesByFile,
  listPassagesByChat,
  saveFileBundle,
  searchChats,
} from "./chatsRepo";
import { closeDb } from "./db";
import { exportAllDeviceDataJson } from "./exportImport";
import { pruneExpiredChats } from "./retention";
import { getDeviceSettings, updateDeviceSettings } from "./settingsRepo";

describe("device storage (IndexedDB)", () => {
  beforeEach(async () => {
    await deleteAllDeviceData();
  });

  afterEach(async () => {
    await closeDb();
  });

  it("creates, lists, searches, and cascade-deletes chats", async () => {
    await createChat({ id: "c1", title: "Blood sugar check", lang: "en", now: 1000 });
    await createChat({ id: "c2", title: "Thyroid report", lang: "en", now: 2000 });

    await addMessage({
      id: "m1",
      chatId: "c1",
      role: "user",
      text: "What is fasting glucose?",
      createdAt: 1100,
    });

    await saveFileBundle({
      file: {
        id: "f_file1",
        chatId: "c2",
        fileIndex: 1,
        label: "Report 1",
        name: "tsh_lab.pdf",
        mime: "application/pdf",
        sizeBytes: 2048,
        pageCount: 1,
        legibility: "good",
        readingMode: "enhanced",
        patientSpecies: "human",
        createdAt: 2100,
      },
      pages: [
        {
          id: "p_1",
          chatId: "c2",
          fileId: "f_file1",
          page: 1,
          blob: null,
          width: 1000,
          height: 1400,
          lines: [{ kind: "row", text: "TSH 2.4 mIU/L", box: [10, 20, 400, 50] }],
          text: "TSH 2.4 mIU/L",
        },
      ],
      passages: [
        {
          id: "c2:f1",
          passageId: "f1",
          chatId: "c2",
          fileId: "f_file1",
          fileLabel: "Report 1 · page 1",
          page: 1,
          order: 1,
          text: "TSH 2.4 mIU/L",
          boxes: [[10, 20, 400, 50]],
        },
      ],
    });

    const chats = await listChats();
    expect(chats.map((c) => c.id)).toEqual(["c2", "c1"]);

    const byPassage = await searchChats("mIU/L");
    expect(byPassage.map((c) => c.id)).toEqual(["c2"]);

    const byMsg = await searchChats("fasting");
    expect(byMsg.map((c) => c.id)).toEqual(["c1"]);

    await deleteChat("c2");
    expect((await listChats()).map((c) => c.id)).toEqual(["c1"]);
    expect(await listFiles("c2")).toHaveLength(0);
    expect(await listPagesByFile("f_file1")).toHaveLength(0);
    expect(await listPassagesByChat("c2")).toHaveLength(0);
    expect(await listMessages("c1")).toHaveLength(1);
  });

  it("persists device settings and prunes expired chats", async () => {
    const initial = await getDeviceSettings();
    expect(initial.retentionDays).toBe("forever");
    expect(initial.readingMode).toBe("enhanced");

    const updated = await updateDeviceSettings({ retentionDays: 30, enhancedConsent: true });
    expect(updated.retentionDays).toBe(30);
    expect(updated.enhancedConsent).toBe(true);

    const now = 100 * 86_400_000;
    await createChat({ id: "old", title: "Old chat", lang: "en", now: now - 40 * 86_400_000 });
    await createChat({ id: "recent", title: "Recent chat", lang: "en", now: now - 5 * 86_400_000 });

    const removed = await pruneExpiredChats(30, now);
    expect(removed).toBe(1);
    expect((await listChats()).map((c) => c.id)).toEqual(["recent"]);
  });

  it("exports device data as JSON and clears everything on deleteAll", async () => {
    await createChat({ id: "c1", title: "Export test", lang: "en", now: 1000 });
    const raw = await exportAllDeviceDataJson();
    const parsed = JSON.parse(raw) as { version: number; chats: { id: string }[] };
    expect(parsed.version).toBe(1);
    expect(parsed.chats.map((c) => c.id)).toEqual(["c1"]);

    await deleteAllDeviceData();
    expect(await listChats()).toHaveLength(0);
  });
});
