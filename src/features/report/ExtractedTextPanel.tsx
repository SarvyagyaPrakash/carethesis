import { Icon } from "../../components/icons";
import type { ReportSession } from "./reportTypes";

export function ExtractedTextPanel({
  session,
  onConfirm,
  onRetryLang,
}: {
  session: ReportSession;
  onConfirm: () => void;
  onRetryLang: () => void;
}) {
  const conf = session.meanConfidence;
  const quality =
    conf >= 80
      ? { label: "Good", color: "var(--label-green)", soft: "var(--label-green-soft)" }
      : conf >= 60
        ? { label: "Fair", color: "var(--label-blue)", soft: "var(--label-blue-soft)" }
        : { label: "Unclear", color: "var(--label-orange)", soft: "var(--label-orange-soft)" };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="extracted-title">
      <div className="modal-panel">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--s2)" }}>
          <h2 id="extracted-title">Check what we read</h2>
          <span
            className="chip"
            style={{ background: quality.soft, color: quality.color, borderColor: quality.color }}
          >
            {quality.label} ({conf}%)
          </span>
        </div>

        {conf < 60 && (
          <p style={{ color: "var(--label-orange)", fontSize: "var(--fs-0)", fontWeight: 600 }}>
            The text looked unclear. For better accuracy, re-photograph the page flat in good light.
          </p>
        )}

        <p style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>
          A misread number can change the meaning, so please check numbers carefully.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", maxHeight: 280, overflowY: "auto" }}>
          {session.pages.map((p) => (
            <div key={p.page} className="card card-soft" style={{ padding: "var(--s3)" }}>
              <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: 4 }}>
                Page {p.page} {p.wasDeskewed ? "· straightened" : ""}
              </div>
              <pre
                style={{
                  margin: 0,
                  whiteSpace: "pre-wrap",
                  fontFamily: "var(--font-body)",
                  fontSize: "0.9rem",
                  color: "var(--ink)",
                }}
              >
                {p.text || "(No text detected on this page)"}
              </pre>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--s2)", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary" onClick={onRetryLang}>
            <Icon name="globe" size={16} />
            Try another language
          </button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>
            <Icon name="check" size={16} />
            Looks right
          </button>
        </div>
      </div>
    </div>
  );
}
