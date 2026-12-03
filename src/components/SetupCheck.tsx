import { useEffect, useState } from "react";
import {
  APP_NAME,
  APP_TAGLINE,
  LABELS,
  LANGUAGES,
  NOT_MEDICAL_ADVICE,
  PRIVACY_MAIN,
  type LabelId,
} from "../../shared/constants";
import type { HealthResponse } from "../../shared/types";
import { fetchHealth } from "../lib/api";

const LABEL_ICONS: Record<LabelId, string> = {
  green: "✓",
  blue: "ℹ",
  orange: "!",
  red: "▲",
};

interface StatusRowProps {
  name: string;
  ok: boolean;
}

function StatusRow({ name, ok }: StatusRowProps) {
  return (
    <li className={`status-row ${ok ? "status-ok" : "status-off"}`}>
      <span className="status-icon" aria-hidden="true">
        {ok ? "✓" : "✕"}
      </span>
      <span className="status-name">{name}</span>
      <span className="status-text">{ok ? "Ready" : "Not configured"}</span>
    </li>
  );
}

export function SetupCheck() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not reach backend");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="page">
      <header className="hero">
        <h1>{APP_NAME}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
        <p className="disclaimer">{NOT_MEDICAL_ADVICE}</p>
      </header>

      <section className="card" aria-labelledby="backend-heading">
        <h2 id="backend-heading">Backend status</h2>
        {error && (
          <p className="error-banner" role="alert">
            <span aria-hidden="true">✕</span> Could not load `/api/health`: {error}
          </p>
        )}
        {!health && !error && <p className="muted">Checking backend…</p>}
        {health && (
          <>
            <p className="muted">
              Environment: <strong>{health.env}</strong>
            </p>
            <ul className="status-list">
              <StatusRow name="Workers AI (AI)" ok={health.bindings.ai} />
              <StatusRow name="D1 Database (DB)" ok={health.bindings.db} />
              <StatusRow name="Vectorize KB (VECTORIZE_KB)" ok={health.bindings.kb} />
              <StatusRow name="Vectorize Cache (VECTORIZE_CACHE)" ok={health.bindings.cache} />
              <StatusRow name="Groq API Key" ok={health.secrets.groq} />
              <StatusRow name="Hugging Face Token" ok={health.secrets.hf} />
              <StatusRow name="Admin Token" ok={health.secrets.admin} />
            </ul>
          </>
        )}
      </section>

      <section className="card" aria-labelledby="labels-heading">
        <h2 id="labels-heading">Confidence labels</h2>
        <div className="label-grid">
          {(Object.keys(LABELS) as LabelId[]).map((key) => {
            const item = LABELS[key];
            return (
              <div
                key={item.id}
                className="label-chip"
                style={{
                  color: `var(--label-${item.id}-color)`,
                  backgroundColor: `var(--label-${item.id}-soft)`,
                  borderColor: `var(--label-${item.id}-color)`,
                }}
              >
                <div className="label-title">
                  <span aria-hidden="true">{LABEL_ICONS[item.id]}</span> {item.title}
                </div>
                <p className="label-meaning">{item.meaning}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card" aria-labelledby="langs-heading">
        <h2 id="langs-heading">Supported languages</h2>
        <ul className="lang-list">
          {LANGUAGES.map((lang) => (
            <li key={lang.code} className="lang-pill">
              <span className="lang-native">{lang.native}</span>
              <span className="lang-english">{lang.english}</span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="card privacy-card">
        <h2>Privacy</h2>
        <p>{PRIVACY_MAIN}</p>
      </footer>
    </main>
  );
}
