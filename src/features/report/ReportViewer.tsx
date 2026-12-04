import { useEffect, useRef, useState } from "react";
import { SUPPORT_CHIPS, type LabelId } from "../../../shared/constants";
import type { SourceRef } from "../../../shared/types";
import { Icon } from "../../components/icons";
import type { ReportSession } from "./reportTypes";

export function ReportViewer({
  open,
  session,
  sources,
  answerLabel,
  initialSourceId,
  onClose,
}: {
  open: boolean;
  session: ReportSession | null;
  sources: SourceRef[];
  answerLabel: LabelId;
  initialSourceId: string | null;
  onClose: () => void;
}) {
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(initialSourceId);
  const [onlySelected, setOnlySelected] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [pulsingId, setPulsingId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedSourceId(initialSourceId);
    setPulsingId(initialSourceId);
  }, [initialSourceId, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !selectedSourceId) return;
    const target = document.getElementById(`hl-${selectedSourceId}-0`);
    if (target) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    }
  }, [open, selectedSourceId]);

  if (!open || !session) return null;

  const showHighlights = answerLabel === "green" || answerLabel === "blue";
  const fileSources = sources.filter((s) => s.kind === "file");
  const passageMap = new Map(session.passages.map((p) => [p.id, p]));

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Uploaded report viewer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel" ref={panelRef}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--s2)" }}>
          <div>
            <h2 style={{ fontSize: "var(--fs-2)" }}>{session.fileName}</h2>
            <div style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap", marginTop: 4 }}>
              <span className="chip" style={{ background: "var(--label-green-soft)", color: "var(--label-green)" }}>
                {SUPPORT_CHIPS.full}
              </span>
              <span className="chip" style={{ background: "var(--label-blue-soft)", color: "var(--label-blue)" }}>
                {SUPPORT_CHIPS.partial}
              </span>
            </div>
          </div>

          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close report viewer">
            <Icon name="close" />
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "var(--s2)" }}>
          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 36, padding: "4px 12px" }}
              onClick={() => setZoom((z) => Math.max(100, z - 25))}
              aria-label="Zoom out"
            >
              −
            </button>
            <span style={{ fontSize: "var(--fs-0)", minWidth: 46, textAlign: "center" }}>{zoom}%</span>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 36, padding: "4px 12px" }}
              onClick={() => setZoom((z) => Math.min(250, z + 25))}
              aria-label="Zoom in"
            >
              +
            </button>
          </div>

          {fileSources.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 36, padding: "4px 12px" }}
              onClick={() => setOnlySelected((v) => !v)}
            >
              {onlySelected ? "Show all sources" : "Show only this source"}
            </button>
          )}
        </div>

        {fileSources.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {fileSources.map((src) => (
              <button
                key={src.id}
                type="button"
                className={`chip chip-btn ${selectedSourceId === src.id ? "chip-lavender" : ""}`}
                style={{ minHeight: 36 }}
                onClick={() => {
                  setSelectedSourceId(src.id);
                  setPulsingId(src.id);
                }}
              >
                Page {src.page ?? 1} · {src.support === "full" ? SUPPORT_CHIPS.full : SUPPORT_CHIPS.partial}
              </button>
            ))}
          </div>
        )}

        <div style={{ overflow: "auto", flex: 1, minHeight: 0 }}>
          {session.pages.map((page) => {
            const pageSources = showHighlights
              ? fileSources.filter(
                  (s) =>
                    (s.page ?? 1) === page.page &&
                    (!onlySelected || !selectedSourceId || s.id === selectedSourceId),
                )
              : [];

            return (
              <div
                key={page.page}
                style={{
                  position: "relative",
                  width: `${zoom}%`,
                  marginBottom: "var(--s3)",
                  border: "1px solid var(--line)",
                  borderRadius: "var(--r-s)",
                  overflow: "hidden",
                  background: "#ffffff",
                }}
              >
                <img
                  src={page.imageUrl}
                  alt={`Report page ${page.page}`}
                  loading="lazy"
                  style={{ display: "block", width: "100%", height: "auto" }}
                />

                {pageSources.map((src) => {
                  const pData = passageMap.get(src.id);
                  if (!pData) return null;
                  const bg =
                    src.support === "full" ? "var(--label-green-hl)" : "var(--label-blue-hl)";
                  return pData.boxes.map((box, bIdx) => (
                    <div
                      key={`${src.id}-${bIdx}`}
                      id={`hl-${src.id}-${bIdx}`}
                      className={pulsingId === src.id && bIdx === 0 ? "hl-pulse" : undefined}
                      style={{
                        position: "absolute",
                        left: `${(box.x / page.width) * 100}%`,
                        top: `${(box.y / page.height) * 100}%`,
                        width: `${(box.w / page.width) * 100}%`,
                        height: `${(box.h / page.height) * 100}%`,
                        background: bg,
                        mixBlendMode: "multiply",
                        borderRadius: "4px",
                        pointerEvents: "none",
                      }}
                    />
                  ));
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
