import { useState } from "react";
import { USER_KEY_MODELS } from "../../../shared/constants";
import { Icon } from "../../components/icons";
import { getUserKey, setUserKey } from "../../lib/storage";

type Provider = keyof typeof USER_KEY_MODELS;

export function KeyPopover({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const existing = getUserKey();
  const [provider, setProvider] = useState<Provider>(existing?.provider ?? "groq");
  const [model, setModel] = useState<string>(
    existing?.model ?? USER_KEY_MODELS[existing?.provider ?? "groq"][0],
  );
  const [keyInput, setKeyInput] = useState(existing?.key ?? "");

  if (!open) return null;

  const models = USER_KEY_MODELS[provider];

  const handleProviderChange = (next: Provider) => {
    setProvider(next);
    setModel(USER_KEY_MODELS[next][0]);
  };

  const handleSave = () => {
    if (!keyInput.trim()) return;
    setUserKey({ provider, key: keyInput.trim(), model });
    onChanged();
    onClose();
  };

  const handleRemove = () => {
    setUserKey(null);
    setKeyInput("");
    onChanged();
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="key-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 id="key-dialog-title">Use your own API key (optional)</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close key dialog">
            <Icon name="close" />
          </button>
        </div>

        <div className="card card-soft" style={{ padding: "var(--s3)", fontSize: "var(--fs-0)", display: "flex", flexDirection: "column", gap: "4px" }}>
          <p>• Your key stays in this browser tab and is forgotten when you close it.</p>
          <p>• It passes through our server to reach the AI provider; we never store or log it.</p>
          <p>• Use a key you can revoke.</p>
          <p>• It only changes the main answer model; the checking model is always ours.</p>
        </div>

        <div style={{ display: "flex", gap: "var(--s4)" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: 44 }}>
            <input
              type="radio"
              name="provider"
              checked={provider === "groq"}
              onChange={() => handleProviderChange("groq")}
            />
            Groq
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: 44 }}>
            <input
              type="radio"
              name="provider"
              checked={provider === "huggingface"}
              onChange={() => handleProviderChange("huggingface")}
            />
            Hugging Face
          </label>
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <span style={{ fontWeight: 600 }}>Model</span>
          <select className="select" value={model} onChange={(e) => setModel(e.target.value)}>
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <span style={{ fontWeight: 600 }}>API key</span>
          <input
            type="password"
            className="input"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder={provider === "groq" ? "gsk_..." : "hf_..."}
            autoComplete="off"
          />
        </label>

        <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--s2)", flexWrap: "wrap" }}>
          {existing ? (
            <button type="button" className="btn btn-ghost" onClick={handleRemove}>
              Remove key
            </button>
          ) : (
            <span />
          )}
          <div style={{ display: "flex", gap: "var(--s2)" }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!keyInput.trim()}
              onClick={handleSave}
            >
              Save key
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
