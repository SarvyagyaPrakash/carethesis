import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { LabelId } from "../../shared/constants";

const EXAMPLES = [
  "What is a normal fasting blood sugar level?",
  "What does hemoglobin measure?",
  "How long does a common cold last?",
];
import type { AskResponse, SourceRef } from "../../shared/types";
import { Icon } from "../components/icons";
import { LegendBar } from "../components/LegendBar";
import { SettingsModal } from "../components/SettingsModal";
import { Sidebar } from "../components/Sidebar";
import { AnswerCard } from "../features/chat/AnswerCard";
import { Composer } from "../features/chat/Composer";
import { useChatStore } from "../features/chat/useChatStore";
import { ReportViewer } from "../features/report/ReportViewer";
import { UploadFlow } from "../features/report/UploadFlow";
import type { MessageRecord } from "../storage/db";

function toAskResponse(m: MessageRecord): AskResponse {
  return {
    ok: true,
    kind: m.kind ?? "answer",
    lane: (m.tech?.hasFile ? "report" : "quick"),
    answer: m.text,
    doctorLine: m.doctorLine ?? "",
    emergencyNote: m.emergencyNote,
    label: m.label ?? "blue",
    origin: (m.tech?.origin === "cache" || m.tech?.origin === "fresh" ? m.tech.origin : null),
    similarity: m.tech?.similarity,
    sources: m.sources ?? [],
    notices: m.notices ?? [],
    judge: (m.tech?.judge === "ok" || m.tech?.judge === "failed" ? m.tech.judge : "skipped"),
    usedUserKey: m.tech?.usedUserKey ?? false,
    usedBackupModel: m.tech?.usedBackupModel ?? false,
    latencyMs: m.tech?.latencyMs ?? 0,
  };
}

export default function ChatPage() {
  const { id: routeChatId } = useParams<{ id?: string }>();
  const navigate = useNavigate();

  const store = useChatStore(routeChatId);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showTech, setShowTech] = useState(false);
  const [input, setInput] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [viewerState, setViewerState] = useState<{
    open: boolean;
    sources: SourceRef[];
    answerText?: string;
    focusId: string | null;
    fileId: string | null;
    label: LabelId;
  }>({ open: false, sources: [], focusId: null, fileId: null, label: "blue" });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = async (overrideText?: string) => {
    const q = (overrideText ?? input).trim();
    if (!q || store.loading) return;
    if (!overrideText) setInput("");
    const out = await store.sendQuestion(q);
    if (out?.chatId && out.chatId !== routeChatId && !store.temporary) {
      navigate(`/chat/${out.chatId}`, { replace: true });
    }
  };

  return (
    <div className={`chat-workspace ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <Sidebar
        open={sidebarOpen}
        chats={store.chats}
        activeChatId={store.activeChatId}
        temporary={store.temporary}
        searchQuery={store.searchQuery}
        onSearchChange={store.setSearchQuery}
        onSelectChat={(id) => {
          store.startNewChat(false);
          navigate(`/chat/${id}`);
        }}
        onNewChat={() => {
          store.startNewChat(false);
          navigate("/chat");
        }}
        onToggleTemporary={() => {
          const nextTemp = !store.temporary;
          store.startNewChat(nextTemp);
          navigate("/chat");
        }}
        onDeleteChat={(id) => {
          void store.removeChat(id).then(() => {
            if (routeChatId === id) navigate("/chat");
          });
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      <div className="chat-main">
        <div className="chat-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: "6px 12px", minHeight: 36, fontSize: "0.85rem" }}
              onClick={() => setSidebarOpen((v) => !v)}
            >
              {sidebarOpen ? "Hide chats" : "Show chats"}
            </button>
          </div>
        </div>

        {!store.settings.deviceNoticeSeen && !store.temporary && (
          <div className="notice-banner" role="status">
            <span>
              <strong>Device memory:</strong> Your chats and uploaded reports are saved only in this browser on this device — never on our server.
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 34, padding: "4px 12px" }}
              onClick={() => void store.updateSettings({ deviceNoticeSeen: true })}
            >
              Got it
            </button>
          </div>
        )}

        {store.temporary && (
          <div className="temp-banner" role="status">
            <span>
              <strong>Temporary chat:</strong> Nothing in this chat (messages or files) is saved to this device.
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 32, padding: "4px 10px", fontSize: "0.82rem" }}
              onClick={() => store.startNewChat(false)}
            >
              Exit temporary
            </button>
          </div>
        )}

        {store.fallbackNotice && (
          <div className="notice-banner" role="status">
            <span>Enhanced reading was busy, so we quietly switched to Private on-device reading for that page.</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="sr-only"
          aria-label="Attach an image or PDF report"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = "";
            if (f) setPendingFile(f);
          }}
        />

        <section className="card chat-shell">
          {store.files.length > 0 && (
            <div className="file-cards-row" style={{ marginBottom: "var(--s3)" }}>
              {store.files.map((f) => (
                <div key={f.id} className="file-card-compact">
                  <Icon name="file" size={16} />
                  <div>
                    <div style={{ fontWeight: 600 }}>{f.label} · {f.name}</div>
                    <div className="muted" style={{ fontSize: "0.78rem" }}>
                      {f.pageCount} page(s) · {f.legibility} · {f.readingMode}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: "4px 10px", minHeight: 30, fontSize: "0.8rem" }}
                    onClick={() =>
                      setViewerState({
                        open: true,
                        sources: [],
                        focusId: null,
                        fileId: f.id,
                        label: "blue",
                      })
                    }
                  >
                    View what we read
                  </button>
                </div>
              ))}
            </div>
          )}

          {pendingFile && (
            <div style={{ marginBottom: "var(--s3)" }}>
              <UploadFlow
                pendingFile={pendingFile}
                chatId={store.activeChatId ?? "pending"}
                fileIndex={store.files.length + 1}
                existingFileCount={store.files.length}
                nextPassageNumber={store.passages.length + 1}
                docLang={store.lang}
                settings={store.settings}
                onUpdateSettings={store.updateSettings}
                onCancel={() => setPendingFile(null)}
                onReady={(bundle) => {
                  setPendingFile(null);
                  void store.addFileBundle(bundle).then(({ chatId }) => {
                    if (chatId && chatId !== routeChatId && !store.temporary) {
                      navigate(`/chat/${chatId}`, { replace: true });
                    }
                    // Only auto-open viewer if reading quality was poor (per D6).
                    if (bundle.file.legibility === "poor") {
                      setViewerState({
                        open: true,
                        sources: [],
                        focusId: null,
                        fileId: bundle.file.id,
                        label: "blue",
                      });
                    }
                  });
                }}
              />
            </div>
          )}

          <div className="chat-messages">
            {store.messages.length === 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
                <p className="muted">
                  Ask a health question in your language, or attach a lab report / prescription photo or PDF.
                </p>
                <div className="empty-examples">
                  {EXAMPLES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: "0.85rem", padding: "6px 12px", minHeight: 36 }}
                      onClick={() => void handleSend(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              store.messages.map((m, idx) =>
                m.role === "user" ? (
                  <div key={m.id} className="msg-user-row">
                    <div className="msg-user">{m.text}</div>
                  </div>
                ) : (
                  <AnswerCard
                    key={m.id}
                    response={toAskResponse(m)}
                    lang={store.lang}
                    isLatest={idx === store.messages.length - 1}
                    showTechDefault={showTech}
                    tech={m.tech}
                    onOpenSource={(sources, focusId, label) =>
                      setViewerState({
                        open: true,
                        sources,
                        answerText: m.text,
                        focusId,
                        fileId: null,
                        label,
                      })
                    }
                  />
                ),
              )
            )}
            {store.loading && (
              <div className="chat-thinking" role="status" aria-live="polite">
                <span className="thinking-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span>
                  {store.files.length > 0
                    ? "Reading your report & checking sources…"
                    : "Checking trusted sources…"}
                </span>
              </div>
            )}
          </div>

          {store.error && (
            <div className="notice-banner" role="alert" style={{ marginBottom: "var(--s3)" }}>
              <span>{store.error}</span>
            </div>
          )}

          <Composer
            value={input}
            onChange={setInput}
            lang={store.lang}
            onLangChange={store.setLang}
            hasFile={store.files.length > 0}
            fileName={store.files.length > 0 ? `${store.files.length} file(s)` : undefined}
            onClearFile={() => store.startNewChat(store.temporary)}
            onAttachClick={() => fileInputRef.current?.click()}
            onSend={() => void handleSend()}
            disabled={store.loading || Boolean(pendingFile)}
            textareaRef={textareaRef}
          />
        </section>

        <LegendBar showTech={showTech} onToggleTech={setShowTech} />
      </div>

      <SettingsModal
        open={settingsOpen}
        settings={store.settings}
        onUpdateSettings={store.updateSettings}
        onDataChanged={store.reloadAfterDataChange}
        onClose={() => setSettingsOpen(false)}
      />

      <ReportViewer
        open={viewerState.open}
        files={store.files}
        pages={store.pages}
        passages={store.passages}
        sources={viewerState.sources}
        answerText={viewerState.answerText}
        answerLabel={viewerState.label}
        initialSourceId={viewerState.focusId}
        initialFileId={viewerState.fileId}
        onClose={() => setViewerState((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}
