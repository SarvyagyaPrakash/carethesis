import { useEffect, useRef } from "react";
import {
  CACHE_TOOLTIP,
  LABELS,
  NOTICE_TEXT,
  ORIGIN_LABELS,
  SUPPORT_CHIPS,
  type LangCode,
} from "../../../shared/constants";
import type { AskResponse, SourceRef } from "../../../shared/types";
import { Icon } from "../../components/icons";
import { TechDetails } from "./TechDetails";

export function AnswerCard({
  response,
  lang,
  isLatest,
  showTechDefault,
  tech,
  onOpenSource,
}: {
  response: AskResponse;
  lang: LangCode;
  isLatest: boolean;
  showTechDefault: boolean;
  tech?: { hasFile: boolean; passageCount: number; passageIds: string[]; historyLength: number };
  onOpenSource?: (sources: SourceRef[], focusId: string, label: AskResponse["label"]) => void;
}) {
  const headingRef = useRef<HTMLDivElement>(null);
  const labelInfo = LABELS[response.label];

  useEffect(() => {
    if (isLatest) {
      headingRef.current?.focus();
    }
  }, [isLatest]);

  if (response.kind === "emergency" || response.kind === "self_harm") {
    return (
      <article
        className="answer-card"
        lang={lang}
        style={{
          borderColor: "var(--label-red)",
          background: "var(--label-red-soft)",
        }}
      >
        <div
          ref={headingRef}
          tabIndex={-1}
          className="answer-badge"
          style={{ color: "var(--label-red)", background: "var(--paper)" }}
        >
          <Icon name={labelInfo.icon} size={20} />
          {labelInfo.title}
        </div>
        <p className="answer-body" style={{ fontWeight: 600 }}>
          {response.answer}
        </p>
      </article>
    );
  }

  return (
    <article
      className="answer-card"
      lang={lang}
      style={{
        borderColor: `var(--label-${response.label})`,
      }}
    >
      <div
        ref={headingRef}
        tabIndex={-1}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "var(--s2)" }}
      >
        <span
          className="answer-badge"
          style={{
            color: `var(--label-${response.label})`,
            background: `var(--label-${response.label}-soft)`,
          }}
        >
          <Icon name={labelInfo.icon} size={18} />
          {labelInfo.title}
        </span>

        {response.origin && (
          <span
            className={`chip ${response.origin === "cache" ? "chip-sage" : "chip-lavender"}`}
            title={response.origin === "cache" ? CACHE_TOOLTIP : undefined}
          >
            {ORIGIN_LABELS[response.origin]}
          </span>
        )}
      </div>

      {response.emergencyNote && (
        <div className="emergency-strip" role="note">
          <Icon name="siren" size={18} />
          <span>{response.emergencyNote}</span>
        </div>
      )}

      <p className="answer-body">{response.answer}</p>

      {response.notices.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {response.notices.map((code) => (
            <div
              key={code}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "var(--fs-0)",
                color: "var(--ink-2)",
              }}
            >
              <Icon name="info" size={15} />
              <span>{NOTICE_TEXT[code]}</span>
            </div>
          ))}
        </div>
      )}

      {response.sources.length > 0 && (
        <div className="source-list" aria-label="Sources">
          {response.sources.map((src) => {
            const supportText =
              src.support === "full" ? SUPPORT_CHIPS.full : SUPPORT_CHIPS.partial;
            if (src.kind === "file" && onOpenSource) {
              return (
                <button
                  key={src.id}
                  type="button"
                  className="chip chip-btn chip-lavender"
                  onClick={() => onOpenSource(response.sources, src.id, response.label)}
                >
                  <Icon name="file" size={15} />
                  <span>
                    Page {src.page ?? 1} · {supportText}
                  </span>
                </button>
              );
            }
            return src.url ? (
              <a
                key={src.id}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="chip"
                style={{ textDecoration: "none", minHeight: 44 }}
              >
                <Icon name="book" size={15} />
                <span>
                  {src.title} · {supportText}
                </span>
              </a>
            ) : (
              <span key={src.id} className="chip">
                <Icon name="book" size={15} />
                <span>
                  {src.title} · {supportText}
                </span>
              </span>
            );
          })}
        </div>
      )}

      {response.doctorLine && (
        <p className="answer-doctor">{response.doctorLine}</p>
      )}

      <TechDetails response={response} defaultOpen={showTechDefault} tech={tech} />
    </article>
  );
}
