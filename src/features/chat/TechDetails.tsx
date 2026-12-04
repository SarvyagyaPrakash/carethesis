import { useState } from "react";
import type { AskResponse } from "../../../shared/types";

export function TechDetails({
  response,
  defaultOpen,
}: {
  response: AskResponse;
  defaultOpen: boolean;
}) {
  const [localOpen, setLocalOpen] = useState<boolean | null>(null);
  const open = localOpen ?? defaultOpen;

  return (
    <div style={{ fontSize: "0.85rem", color: "var(--ink-2)" }}>
      <button
        type="button"
        className="btn btn-ghost"
        style={{ minHeight: 36, padding: "4px 10px", fontSize: "0.82rem" }}
        aria-expanded={open}
        onClick={() => setLocalOpen(!open)}
      >
        {open ? "Hide technical details" : "Technical details"}
      </button>

      {open && (
        <div
          style={{
            marginTop: "var(--s2)",
            padding: "var(--s2) var(--s3)",
            background: "var(--paper-2)",
            borderRadius: "var(--r-s)",
            border: "1px solid var(--line)",
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--s3)",
          }}
        >
          <span>Origin: <strong>{response.origin ?? "none"}</strong></span>
          {response.similarity !== undefined && (
            <span>Similarity: <strong>{response.similarity.toFixed(3)}</strong></span>
          )}
          <span>Latency: <strong>{response.latencyMs} ms</strong></span>
          <span>Judge: <strong>{response.judge}</strong></span>
          <span>Backup: <strong>{response.usedBackupModel ? "yes" : "no"}</strong></span>
          <span>User key: <strong>{response.usedUserKey ? "yes" : "no"}</strong></span>
        </div>
      )}
    </div>
  );
}
