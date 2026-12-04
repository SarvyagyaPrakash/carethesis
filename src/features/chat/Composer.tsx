import { useRef, type KeyboardEvent } from "react";
import {
  INPUT_LIMITS,
  LANGUAGES,
  QUICK_ASK_MAX_CHARS_CJK,
  QUICK_ASK_MAX_WORDS,
  type LangCode,
} from "../../../shared/constants";
import { Icon } from "../../components/icons";
import { VoiceButton } from "../voice/VoiceButton";

export function Composer({
  value,
  onChange,
  lang,
  onLangChange,
  hasFile,
  fileName,
  onClearFile,
  onAttachClick,
  onKeyClick,
  hasUserKey,
  onSend,
  disabled,
  textareaRef,
}: {
  value: string;
  onChange: (next: string) => void;
  lang: LangCode;
  onLangChange: (next: LangCode) => void;
  hasFile: boolean;
  fileName?: string;
  onClearFile: () => void;
  onAttachClick: () => void;
  onKeyClick: () => void;
  hasUserKey: boolean;
  onSend: () => void;
  disabled: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const inputRef = textareaRef ?? localRef;

  const langInfo = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  const modeChipText = hasFile
    ? `Report mode · your file stays on this device${fileName ? ` (${fileName})` : ""}`
    : langInfo.lengthMode === "chars"
      ? `Quick Ask · up to ${QUICK_ASK_MAX_CHARS_CJK} characters`
      : `Quick Ask · up to ${QUICK_ASK_MAX_WORDS} words`;

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && value.trim().length > 0) {
        onSend();
      }
    }
  };

  const handleInput = (next: string) => {
    onChange(next.slice(0, INPUT_LIMITS.questionMaxChars));
    const el = inputRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    }
  };

  const nearLimit = value.length >= INPUT_LIMITS.questionMaxChars - 80;

  return (
    <div className="composer-wrap">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
        <span className={`chip ${hasFile ? "chip-lavender" : "chip-sage"}`}>
          <Icon name={hasFile ? "file" : "sparkle"} size={15} />
          <span>{modeChipText}</span>
          {hasFile && (
            <button
              type="button"
              onClick={onClearFile}
              aria-label="Remove attached file"
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "0 4px",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              <Icon name="close" size={14} />
            </button>
          )}
        </span>
        {nearLimit && (
          <span style={{ fontSize: "0.82rem", color: "var(--ink-3)" }}>
            {value.length}/{INPUT_LIMITS.questionMaxChars}
          </span>
        )}
      </div>

      <div className="composer-box" style={{ position: "relative" }}>
        <button
          type="button"
          className="icon-btn"
          disabled={disabled}
          onClick={onAttachClick}
          aria-label="Attach medical report (image or PDF)"
          title="Attach image or PDF"
        >
          <Icon name="paperclip" />
        </button>

        <textarea
          ref={inputRef}
          className="composer-textarea"
          rows={1}
          value={value}
          disabled={disabled}
          onChange={(e) => handleInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={hasFile ? "Ask about your report…" : "Type or speak your question…"}
          aria-label="Ask a health question"
        />

        <div className="composer-controls">
          <VoiceButton
            lang={lang}
            disabled={disabled}
            onTranscript={(text) => handleInput(value ? `${value.trim()} ${text}` : text)}
          />

          <button
            type="button"
            className="icon-btn"
            onClick={onKeyClick}
            aria-label="Use your own API key"
            title="Own API key (optional)"
          >
            <Icon name="key" />
            {hasUserKey && <span className="icon-dot" aria-hidden="true" />}
          </button>

          <select
            className="lang-select"
            aria-label="Reply language"
            value={lang}
            onChange={(e) => onLangChange(e.target.value as LangCode)}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-primary"
            style={{ minHeight: 44, padding: "0 16px" }}
            disabled={disabled || value.trim().length === 0}
            onClick={onSend}
            aria-label="Send question"
          >
            <Icon name="send" />
          </button>
        </div>
      </div>
    </div>
  );
}
