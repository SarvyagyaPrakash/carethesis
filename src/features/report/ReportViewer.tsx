import { useEffect, useMemo, useState } from "react";
import { LABELS, SUPPORT_CHIPS, type LabelId } from "../../../shared/constants";
import type { SourceRef } from "../../../shared/types";
import { Icon } from "../../components/icons";
import type { FileRecord, PageRecord, PassageRecord } from "../../storage/db";
import { pickRelevantLineBoxes } from "./reportUtils";

interface ReportViewerProps {
  open: boolean;
  files: FileRecord[];
  pages: PageRecord[];
  passages: PassageRecord[];
  sources: SourceRef[];
  answerText?: string;
  answerLabel: LabelId;
  initialSourceId: string | null;
  initialFileId?: string | null;
  onClose: () => void;
}

function mergeLineBoxes(boxes: [number, number, number, number][]): [number, number, number, number][] {
  if (boxes.length <= 1) return boxes;
  const sorted = [...boxes].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const merged: [number, number, number, number][] = [];
  for (const b of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && Math.abs(b[1] - prev[1]) <= 12 && Math.abs(b[3] - prev[3]) <= 12) {
      prev[0] = Math.min(prev[0], b[0]);
      prev[1] = Math.min(prev[1], b[1]);
      prev[2] = Math.max(prev[2], b[2]);
      prev[3] = Math.max(prev[3], b[3]);
    } else {
      merged.push([...b] as [number, number, number, number]);
    }
  }
  return merged;
}

export function ReportViewer({
  open,
  files,
  pages,
  passages,
  sources,
  answerText,
  answerLabel,
  initialSourceId,
  initialFileId,
  onClose,
}: ReportViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [activeSourceId, setActiveSourceId] = useState<string | null>(initialSourceId);
  const [showTextPanel, setShowTextPanel] = useState(false);

  const fileSources = useMemo(() => sources.filter((s) => s.kind === "file"), [sources]);

  useEffect(() => {
    if (!open) return;
    setActiveSourceId(initialSourceId);
    if (initialFileId) {
      setActiveFileId(initialFileId);
    } else if (initialSourceId) {
      const p = passages.find((ps) => ps.passageId === initialSourceId);
      if (p) setActiveFileId(p.fileId);
    } else if (files.length > 0) {
      setActiveFileId(files[0].id);
    }
  }, [open, initialSourceId, initialFileId, passages, files]);

  // Create object URLs on demand ONLY while the viewer is open.
  const pageUrls = useMemo(() => {
    if (!open) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const p of pages) {
      if (p.blob) {
        map.set(p.id, URL.createObjectURL(p.blob));
      }
    }
    return map;
  }, [open, pages]);

  useEffect(() => {
    return () => {
      for (const url of pageUrls.values()) {
        URL.revokeObjectURL(url);
      }
    };
  }, [pageUrls]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || files.length === 0) return null;

  const currentFile = files.find((f) => f.id === activeFileId) ?? files[0];
  const filePages = pages.filter((p) => p.fileId === currentFile.id).sort((a, b) => a.page - b.page);

  const highlightedPassages = passages.filter((p) => {
    if (p.fileId !== currentFile.id) return false;
    if (activeSourceId) return p.passageId === activeSourceId;
    return fileSources.some((s) => s.id === p.passageId);
  });

  const boxesReliable = highlightedPassages.some((p) => p.boxes.length > 0);
  const hlColor = LABELS[answerLabel]?.highlight ?? "rgba(26, 95, 180, 0.30)";

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Report viewer">
      <div className="modal-panel" style={{ maxWidth: 960, width: "95vw", maxHeight: "90vh", display: "flex", flexDirection: "column" }}>
        <div className="viewer-header" style={{ paddingBottom: "var(--s3)", borderBottom: "1px solid var(--line)" }}>
          <div>
            <h2 style={{ fontSize: "var(--fs-2)" }}>{currentFile.label} · {currentFile.name}</h2>
            <p className="muted" style={{ fontSize: "0.85rem" }}>
              Read with {currentFile.readingMode === "enhanced" ? "Enhanced vision" : "Private on-device OCR"} · Legibility: {currentFile.legibility}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
            <button type="button" className="btn btn-secondary" onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}>
              −
            </button>
            <span style={{ fontSize: "0.85rem", minWidth: 44, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
            <button type="button" className="btn btn-secondary" onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}>
              +
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setShowTextPanel((v) => !v)}>
              {showTextPanel ? "Show pages" : "View what we read"}
            </button>
            <button type="button" className="icon-btn" aria-label="Close viewer" onClick={onClose}>
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>

        {files.length > 1 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)", padding: "var(--s2) 0" }}>
            {files.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`btn ${f.id === currentFile.id ? "btn-primary" : "btn-secondary"}`}
                style={{ padding: "5px 12px", fontSize: "0.85rem", minHeight: 34 }}
                onClick={() => setActiveFileId(f.id)}
              >
                {f.label} ({f.name})
              </button>
            ))}
          </div>
        )}

        {fileSources.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)", padding: "var(--s2) 0" }}>
            {fileSources.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`chip ${activeSourceId === s.id ? "chip-lavender" : "chip-sage"}`}
                onClick={() => {
                  setActiveSourceId(s.id);
                  const ps = passages.find((p) => p.passageId === s.id);
                  if (ps) setActiveFileId(ps.fileId);
                }}
              >
                {s.fileLabel ?? `Page ${s.page ?? 1}`} · {SUPPORT_CHIPS[s.support === "full" ? "full" : "partial"]}
              </button>
            ))}
            {activeSourceId && (
              <button type="button" className="btn btn-ghost" onClick={() => setActiveSourceId(null)}>
                Show all cited
              </button>
            )}
          </div>
        )}

        <div style={{ flex: 1, overflow: "auto", paddingTop: "var(--s3)" }}>
          {showTextPanel ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
              {filePages.map((pg) => (
                <div key={pg.id} className="card" style={{ background: "var(--paper-2)" }}>
                  <strong style={{ display: "block", marginBottom: "var(--s2)" }}>Page {pg.page}</strong>
                  <pre style={{ whiteSpace: "pre-wrap", fontSize: "var(--fs-0)", fontFamily: "inherit" }}>
                    {pg.text || "(No readable text on this page)"}
                  </pre>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
              {fileSources.length > 0 && !boxesReliable && (
                <div className="notice-banner">
                  <span>Exact highlight boxes were not available for this excerpt — see the cited lines below.</span>
                </div>
              )}

              {filePages.map((pg) => {
                const url = pageUrls.get(pg.id);
                const pagePassages = highlightedPassages.filter((p) => p.page === pg.page);
                const mergedBoxes = mergeLineBoxes(
                  pickRelevantLineBoxes(pagePassages, pg.lines, answerText),
                );

                return (
                  <div key={pg.id} style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
                    <div className="muted" style={{ fontSize: "0.85rem" }}>Page {pg.page}</div>
                    {url ? (
                      <div
                        style={{
                          position: "relative",
                          width: `${Math.round(zoom * 100)}%`,
                          maxWidth: "100%",
                          border: "1px solid var(--line)",
                          borderRadius: "var(--r-s)",
                          overflow: "hidden",
                        }}
                      >
                        <img src={url} alt={`${currentFile.name} page ${pg.page}`} style={{ display: "block", width: "100%", height: "auto" }} />
                        {mergedBoxes.length > 0 && (
                          <svg
                            viewBox="0 0 1000 1000"
                            preserveAspectRatio="none"
                            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
                          >
                            {mergedBoxes.map((b, i) => (
                              <rect
                                key={i}
                                x={b[0]}
                                y={b[1]}
                                width={Math.max(1, b[2] - b[0])}
                                height={Math.max(1, b[3] - b[1])}
                                fill={hlColor}
                                stroke="rgba(26, 95, 180, 0.75)"
                                strokeWidth={2}
                                rx={3}
                              />
                            ))}
                          </svg>
                        )}
                      </div>
                    ) : (
                      <div className="card" style={{ background: "var(--paper-2)" }}>
                        <p className="muted" style={{ fontSize: "0.85rem", marginBottom: "var(--s2)" }}>
                          Page image unavailable (showing extracted text):
                        </p>
                        <pre style={{ whiteSpace: "pre-wrap", fontSize: "var(--fs-0)", fontFamily: "inherit" }}>
                          {pg.text}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}

              {highlightedPassages.length > 0 && (
                <div className="card" style={{ background: "var(--paper-2)" }}>
                  <strong style={{ display: "block", marginBottom: "var(--s2)" }}>Cited lines</strong>
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
                    {highlightedPassages.map((p) => (
                      <div key={p.id} style={{ fontSize: "var(--fs-0)", borderLeft: "3px solid var(--label-blue)", paddingLeft: "var(--s3)" }}>
                        <div className="muted" style={{ fontSize: "0.8rem" }}>{p.fileLabel}</div>
                        <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{p.text}</pre>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
