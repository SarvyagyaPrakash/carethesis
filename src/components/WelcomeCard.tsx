import { useEffect, useRef } from "react";
import {
  LABELS,
  ORIGIN_LABELS,
  PRIVACY_DEVICE_LINE,
  PRIVACY_FILE_LINE,
  PRIVACY_MAIN,
  PRIVACY_READING_LINE,
  type LabelId,
} from "../../shared/constants";
import { Icon } from "./icons";

export function WelcomeCard({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" ref={panelRef}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 id="welcome-title">Welcome to Carethesis</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close welcome dialog"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>

        <p style={{ color: "var(--ink-2)" }}>
          A calm space for plain-language health information, checked against trusted medical
          sources and available in your chosen language.
        </p>

        <div>
          <h3 style={{ fontSize: "var(--fs-1)", marginBottom: "var(--s2)" }}>Confidence labels</h3>
          <div style={{ display: "grid", gap: "var(--s2)" }}>
            {(Object.keys(LABELS) as LabelId[]).map((id) => {
              const item = LABELS[id];
              return (
                <div
                  key={id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "var(--s3)",
                    padding: "8px 12px",
                    borderRadius: "var(--r-s)",
                    background: `var(--label-${id}-soft)`,
                    color: `var(--label-${id})`,
                  }}
                >
                  <Icon name={item.icon} size={18} />
                  <div>
                    <strong>{item.title}</strong> — <span style={{ color: "var(--ink)" }}>{item.meaning}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
          <span className="chip chip-sage">{ORIGIN_LABELS.cache}</span>
          <span className="chip chip-lavender">{ORIGIN_LABELS.fresh}</span>
        </div>

        <div className="card card-soft" style={{ padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--fs-0)" }}>
          <strong>Privacy</strong>
          <p>{PRIVACY_MAIN}</p>
          <p>{PRIVACY_FILE_LINE}</p>
          <p>{PRIVACY_DEVICE_LINE}</p>
          <p>{PRIVACY_READING_LINE}</p>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button ref={closeBtnRef} type="button" className="btn btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
