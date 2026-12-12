import { useEffect, useState } from "react";
import { deleteAllDeviceData } from "../storage/chatsRepo";
import type { DeviceSettings, ReadingMode, RetentionDays } from "../storage/db";
import { exportAllDeviceDataJson } from "../storage/exportImport";
import { getStorageUsageSummary, pruneExpiredChats, type StorageUsageSummary } from "../storage/retention";
import { Icon } from "./icons";

interface SettingsModalProps {
  open: boolean;
  settings: DeviceSettings;
  onUpdateSettings: (patch: Partial<DeviceSettings>) => Promise<void>;
  onDataChanged: () => Promise<void>;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SettingsModal({
  open,
  settings,
  onUpdateSettings,
  onDataChanged,
  onClose,
}: SettingsModalProps) {
  const [usage, setUsage] = useState<StorageUsageSummary | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmDelete(false);
      setStatusMsg(null);
      return;
    }
    void getStorageUsageSummary().then(setUsage);
  }, [open]);

  if (!open) return null;

  const handleModeChange = async (mode: ReadingMode) => {
    await onUpdateSettings({ readingMode: mode });
    setStatusMsg("Reading mode updated.");
  };

  const handleRetentionChange = async (raw: string) => {
    const retentionDays: RetentionDays = raw === "30" ? 30 : raw === "90" ? 90 : "forever";
    await onUpdateSettings({ retentionDays });
    const pruned = await pruneExpiredChats(retentionDays);
    await onDataChanged();
    setUsage(await getStorageUsageSummary());
    setStatusMsg(pruned > 0 ? `Retention updated (${pruned} old chat(s) removed).` : "Retention updated.");
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      const json = await exportAllDeviceDataJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `carethesis-device-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg("Exported device data as JSON.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    setBusy(true);
    try {
      await deleteAllDeviceData();
      await onDataChanged();
      setUsage(await getStorageUsageSummary());
      setConfirmDelete(false);
      setStatusMsg("All chats, files, and settings on this device were deleted.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="modal-panel" style={{ maxWidth: 520 }}>
        <div className="viewer-header" style={{ padding: "0 0 var(--s3)", borderBottom: "1px solid var(--line)" }}>
          <h2 id="settings-title" style={{ fontSize: "var(--fs-2)" }}>Settings &amp; Device Memory</h2>
          <button type="button" className="icon-btn" aria-label="Close settings" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s4)", marginTop: "var(--s4)" }}>
          <div>
            <strong style={{ display: "block", marginBottom: 4 }}>Report reading mode</strong>
            <p className="muted" style={{ fontSize: "var(--fs-0)", marginBottom: "var(--s2)" }}>
              Enhanced reading sends one page image at a time to our open-weight vision reader (never stored). Private mode runs Tesseract only on your device.
            </p>
            <div style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap" }}>
              <button
                type="button"
                className={`btn ${settings.readingMode === "enhanced" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => void handleModeChange("enhanced")}
              >
                Enhanced reading
              </button>
              <button
                type="button"
                className={`btn ${settings.readingMode === "private" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => void handleModeChange("private")}
              >
                Private (on-device only)
              </button>
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: "var(--s2)", fontSize: "var(--fs-0)" }}>
              <input
                type="checkbox"
                checked={settings.enhancedConsent}
                onChange={(e) => void onUpdateSettings({ enhancedConsent: e.target.checked })}
              />
              <span>Remember my consent for Enhanced reading</span>
            </label>
          </div>

          <div style={{ borderTop: "1px solid var(--line)", paddingTop: "var(--s3)" }}>
            <label htmlFor="settings-retention-select" style={{ display: "block", fontWeight: 700, marginBottom: 4 }}>
              Auto-delete chats on this device
            </label>
            <select
              id="settings-retention-select"
              aria-label="Auto-delete chats on this device"
              value={String(settings.retentionDays)}
              onChange={(e) => void handleRetentionChange(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "var(--r-s)",
                border: "1px solid var(--line)",
                background: "var(--paper)",
              }}
            >
              <option value="forever">Keep forever (until I delete)</option>
              <option value="90">Delete after 90 days</option>
              <option value="30">Delete after 30 days</option>
            </select>
          </div>

          <div style={{ borderTop: "1px solid var(--line)", paddingTop: "var(--s3)" }}>
            <strong style={{ display: "block", marginBottom: 4 }}>Storage used on this device</strong>
            <p className="muted" style={{ fontSize: "var(--fs-0)" }}>
              {usage
                ? `${formatBytes(usage.usedBytes)} · ${usage.chatCount} chat(s) · ${usage.fileCount} file(s)`
                : "Calculating…"}
            </p>
            <div style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap", marginTop: "var(--s3)" }}>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void handleExport()}>
                Export (JSON)
              </button>
              {!confirmDelete ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ color: "var(--label-red)" }}
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete all data on this device
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: "var(--label-red)" }}
                  disabled={busy}
                  onClick={() => void handleDeleteAll()}
                >
                  Confirm delete everything
                </button>
              )}
            </div>
          </div>

          {statusMsg && (
            <p style={{ fontSize: "var(--fs-0)", color: "var(--label-green)" }}>{statusMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
}
