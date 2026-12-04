import { useCallback, useEffect, useState } from "react";
import { INPUT_LIMITS, type LangCode } from "../../../shared/constants";
import type { AskResponse } from "../../../shared/types";
import { askApi, embedApi } from "../../lib/api";
import { getSavedLang, setSavedLang } from "../../lib/storage";
import {
  addMessage,
  createChat,
  deleteChat,
  listChats,
  listFiles,
  listMessages,
  listPagesByChat,
  listPassagesByChat,
  saveFileBundle,
  searchChats,
} from "../../storage/chatsRepo";
import type {
  ChatRecord,
  DeviceSettings,
  FileRecord,
  MessageRecord,
  MessageTechInfo,
  PageRecord,
  PassageRecord,
} from "../../storage/db";
import { pruneExpiredChats } from "../../storage/retention";
import { DEFAULT_DEVICE_SETTINGS, getDeviceSettings, updateDeviceSettings } from "../../storage/settingsRepo";
import type { ProcessedFileBundle } from "../report/UploadFlow";
import { buildAskPayload } from "./buildAskPayload";

export function useChatStore(routeChatId?: string) {
  const [settings, setSettings] = useState<DeviceSettings>(DEFAULT_DEVICE_SETTINGS);
  const [chats, setChats] = useState<ChatRecord[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(routeChatId ?? null);
  const [temporary, setTemporary] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [lang, setLangState] = useState<LangCode>(() => getSavedLang());

  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [passages, setPassages] = useState<PassageRecord[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState(false);

  const refreshChats = useCallback(async (q = searchQuery) => {
    const list = q.trim() ? await searchChats(q) : await listChats();
    setChats(list);
  }, [searchQuery]);

  // Initial load: settings + retention prune + chat list.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const s = await getDeviceSettings();
      await pruneExpiredChats(s.retentionDays);
      const list = await listChats();
      if (!cancelled) {
        setSettings(s);
        setChats(list);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh chat list when searchQuery changes.
  useEffect(() => {
    void refreshChats(searchQuery);
  }, [searchQuery, refreshChats]);

  // Load active chat contents when routeChatId changes (unless in temporary mode).
  useEffect(() => {
    if (temporary) return;
    const id = routeChatId ?? null;
    setActiveChatId(id);
    if (!id) {
      setMessages([]);
      setFiles([]);
      setPages([]);
      setPassages([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      const [msgs, fls, pgs, pss] = await Promise.all([
        listMessages(id),
        listFiles(id),
        listPagesByChat(id),
        listPassagesByChat(id),
      ]);
      if (!cancelled) {
        setMessages(msgs);
        setFiles(fls);
        setPages(pgs);
        setPassages(pss);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [routeChatId, temporary]);

  const setLang = useCallback((next: LangCode) => {
    setLangState(next);
    setSavedLang(next);
  }, []);

  const handleUpdateSettings = useCallback(async (patch: Partial<DeviceSettings>) => {
    const next = await updateDeviceSettings(patch);
    setSettings(next);
  }, []);

  const startNewChat = useCallback((isTemp = false) => {
    setTemporary(isTemp);
    setActiveChatId(null);
    setMessages([]);
    setFiles([]);
    setPages([]);
    setPassages([]);
    setError(null);
    setFallbackNotice(false);
  }, []);

  const removeChat = useCallback(
    async (id: string) => {
      await deleteChat(id);
      await refreshChats();
      if (activeChatId === id) {
        startNewChat(false);
      }
    },
    [activeChatId, refreshChats, startNewChat],
  );

  const ensurePersistedChatId = useCallback(
    async (titleSeed: string): Promise<string> => {
      if (activeChatId) return activeChatId;
      const newId = crypto.randomUUID();
      await createChat({
        id: newId,
        title: titleSeed.trim().slice(0, 60) || "New chat",
        lang,
      });
      setActiveChatId(newId);
      await refreshChats();
      return newId;
    },
    [activeChatId, lang, refreshChats],
  );

  const addFileBundle = useCallback(
    async (bundle: ProcessedFileBundle): Promise<{ chatId: string | null }> => {
      if (bundle.fellBackToPrivate) setFallbackNotice(true);

      if (temporary) {
        setFiles((prev) => [...prev, bundle.file]);
        setPages((prev) => [...prev, ...bundle.pages]);
        setPassages((prev) => [...prev, ...bundle.passages]);
        return { chatId: null };
      }

      const cid = await ensurePersistedChatId(bundle.file.name);
      const fixedFile: FileRecord = { ...bundle.file, chatId: cid };
      const fixedPages = bundle.pages.map((p) => ({ ...p, chatId: cid }));
      const fixedPassages = bundle.passages.map((p) => ({
        ...p,
        chatId: cid,
        id: `${cid}:${p.passageId}`,
      }));

      await saveFileBundle({ file: fixedFile, pages: fixedPages, passages: fixedPassages });
      setFiles((prev) => [...prev, fixedFile]);
      setPages((prev) => [...prev, ...fixedPages]);
      setPassages((prev) => [...prev, ...fixedPassages]);
      await refreshChats();
      return { chatId: cid };
    },
    [temporary, ensurePersistedChatId, refreshChats],
  );

  const sendQuestion = useCallback(
    async (rawQuestion: string): Promise<{ chatId: string | null; response: AskResponse } | null> => {
      const question = rawQuestion.trim();
      if (!question || loading) return null;
      setLoading(true);
      setError(null);

      try {
        let cid: string | null = activeChatId;
        if (!temporary) {
          cid = await ensurePersistedChatId(question);
        }

        const userMsg: MessageRecord = {
          id: crypto.randomUUID(),
          chatId: cid ?? "temp",
          role: "user",
          text: question,
          createdAt: Date.now(),
        };

        const priorMessages = messages;
        setMessages((prev) => [...prev, userMsg]);
        if (!temporary && cid) {
          await addMessage(userMsg);
        }

        const totalPassageChars = passages.reduce(
          (sum, p) => sum + Math.min(p.text.length, INPUT_LIMITS.passageMaxChars),
          0,
        );
        let questionVector: number[] | undefined;
        if (
          passages.length > INPUT_LIMITS.passagesMax ||
          totalPassageChars > INPUT_LIMITS.totalPassageChars
        ) {
          try {
            questionVector = (await embedApi([question]))[0];
          } catch {
            // Fall back to order-based selection if embed fails.
          }
        }

        const payload = buildAskPayload({
          question,
          lang,
          files,
          passages,
          messages: priorMessages,
          questionVector,
        });

        const res = await askApi(payload.request);
        const tech: MessageTechInfo = {
          ...payload.tech,
          origin: res.origin,
          similarity: res.similarity,
          judge: res.judge,
          latencyMs: res.latencyMs,
          usedUserKey: res.usedUserKey,
          usedBackupModel: res.usedBackupModel,
        };

        const assistantMsg: MessageRecord = {
          id: crypto.randomUUID(),
          chatId: cid ?? "temp",
          role: "assistant",
          text: res.answer,
          createdAt: Date.now(),
          kind: res.kind,
          doctorLine: res.doctorLine,
          emergencyNote: res.emergencyNote,
          label: res.label,
          sources: res.sources,
          notices: res.notices,
          tech,
        };

        setMessages((prev) => [...prev, assistantMsg]);
        if (!temporary && cid) {
          await addMessage(assistantMsg);
          await refreshChats();
        }
        return { chatId: cid, response: res };
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [loading, activeChatId, temporary, ensurePersistedChatId, messages, passages, lang, files, refreshChats],
  );

  const reloadAfterDataChange = useCallback(async () => {
    const s = await getDeviceSettings();
    setSettings(s);
    await refreshChats();
    if (activeChatId) {
      const exists = (await listChats()).some((c) => c.id === activeChatId);
      if (!exists) startNewChat(false);
    }
  }, [refreshChats, activeChatId, startNewChat]);

  return {
    settings,
    chats,
    activeChatId,
    temporary,
    searchQuery,
    lang,
    messages,
    files,
    pages,
    passages,
    loading,
    error,
    fallbackNotice,
    setSearchQuery,
    setLang,
    updateSettings: handleUpdateSettings,
    startNewChat,
    removeChat,
    addFileBundle,
    sendQuestion,
    reloadAfterDataChange,
    refreshChats,
  };
}
