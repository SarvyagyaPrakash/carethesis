import { useReducer, useState, type DragEvent } from "react";
import type { LangCode } from "../../../shared/constants";
import type { AskResponse, PassageRef, SourceRef } from "../../../shared/types";
import { Icon } from "../../components/icons";
import { askApi, ClientApiError } from "../../lib/api";
import { setUserKey } from "../../lib/storage";
import { AnswerCard } from "./AnswerCard";
import { chatReducer, initialChatState } from "./chatReducer";
import { Composer } from "./Composer";

const EXAMPLES = [
  "What is a normal fasting blood sugar level?",
  "What does hemoglobin measure?",
  "How long does a common cold last?",
];

export function ChatPanel({
  lang,
  onLangChange,
  showTechDefault,
  hasFile,
  fileName,
  selectPassagesForQuestion,
  onClearFile,
  onAttachClick,
  onDropFile,
  onKeyClick,
  hasUserKey,
  onUserKeyRemoved,
  onOpenSource,
  textareaRef,
}: {
  lang: LangCode;
  onLangChange: (next: LangCode) => void;
  showTechDefault: boolean;
  hasFile: boolean;
  fileName?: string;
  selectPassagesForQuestion?: (q: string) => Promise<PassageRef[]>;
  onClearFile: () => void;
  onAttachClick: () => void;
  onDropFile: (file: File) => void;
  onKeyClick: () => void;
  hasUserKey: boolean;
  onUserKeyRemoved: () => void;
  onOpenSource?: (sources: SourceRef[], focusId: string, label: AskResponse["label"]) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const [input, setInput] = useState("");
  const [dragging, setDragging] = useState(false);

  const sendQuestion = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || state.loading) return;
    if (!rawText) setInput("");

    const userId = crypto.randomUUID();
    dispatch({ type: "SEND_START", id: userId, text, lang });

    try {
      const passages =
        hasFile && selectPassagesForQuestion ? await selectPassagesForQuestion(text) : undefined;
      const response = await askApi({
        question: text,
        lang,
        hasFile,
        ...(passages ? { passages } : {}),
      });
      dispatch({ type: "SEND_SUCCESS", id: crypto.randomUUID(), lang, response });
    } catch (err: unknown) {
      if (err instanceof ClientApiError) {
        dispatch({
          type: "SEND_ERROR",
          id: crypto.randomUUID(),
          message: err.message,
          code: err.code,
          retryAfterSec: err.retryAfterSec,
          retryQuestion: text,
        });
      } else {
        dispatch({
          type: "SEND_ERROR",
          id: crypto.randomUUID(),
          message: "Something went wrong. Please try again.",
          code: "internal_error",
          retryQuestion: text,
        });
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onDropFile(file);
  };

  return (
    <section
      id="chat-section"
      className="card chat-card"
      style={dragging ? { borderColor: "var(--focus)", background: "var(--lavender)" } : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <div className="chat-header">
        <h2>Ask anything about your health</h2>
        {(state.messages.length > 0 || hasFile) && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              dispatch({ type: "CLEAR" });
              onClearFile();
            }}
          >
            <Icon name="trash" size={16} />
            Clear chat
          </button>
        )}
      </div>

      {state.messages.length === 0 && (
        <div className="empty-examples">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              className="chip chip-btn chip-lavender"
              onClick={() => {
                setInput(ex);
                textareaRef.current?.focus();
              }}
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      <div className="chat-messages" aria-live="polite">
        {state.messages.map((msg, idx) => {
          const isLatest = idx === state.messages.length - 1;
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="user-bubble" lang={msg.lang}>
                {msg.text}
              </div>
            );
          }
          if (msg.role === "error") {
            return (
              <div
                key={msg.id}
                className="answer-card"
                role="alert"
                style={{ borderColor: "var(--label-orange)", background: "var(--label-orange-soft)" }}
              >
                <div className="answer-badge" style={{ color: "var(--label-orange)" }}>
                  <Icon name="alert" size={18} />
                  {msg.code === "rate_limited"
                    ? "Daily limit reached"
                    : msg.code === "user_key_rejected"
                      ? "API key rejected"
                      : "Could not complete request"}
                </div>
                <p>
                  {msg.message}
                  {msg.retryAfterSec
                    ? ` Resets in about ${Math.ceil(msg.retryAfterSec / 60)} minutes.`
                    : ""}
                </p>
                <div style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap" }}>
                  {msg.code === "user_key_rejected" && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setUserKey(null);
                        onUserKeyRemoved();
                      }}
                    >
                      Remove saved key
                    </button>
                  )}
                  {msg.retryQuestion && msg.code !== "rate_limited" && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => void sendQuestion(msg.retryQuestion)}
                    >
                      Try again
                    </button>
                  )}
                </div>
              </div>
            );
          }
          return (
            <AnswerCard
              key={msg.id}
              response={msg.response}
              lang={msg.lang}
              isLatest={isLatest}
              showTechDefault={showTechDefault}
              onOpenSource={onOpenSource}
            />
          );
        })}

        {state.loading && (
          <div
            className="chip chip-lavender"
            style={{ width: "fit-content", padding: "10px 16px" }}
            role="status"
          >
            <span className="breathe-dots" aria-hidden="true">
              <span className="breathe-dot" />
              <span className="breathe-dot" />
              <span className="breathe-dot" />
            </span>
            <span>Looking in trusted sources…</span>
          </div>
        )}
      </div>

      <Composer
        value={input}
        onChange={setInput}
        lang={lang}
        onLangChange={onLangChange}
        hasFile={hasFile}
        fileName={fileName}
        onClearFile={onClearFile}
        onAttachClick={onAttachClick}
        onKeyClick={onKeyClick}
        hasUserKey={hasUserKey}
        onSend={() => void sendQuestion()}
        disabled={state.loading}
        textareaRef={textareaRef}
      />
    </section>
  );
}
