import { Link } from "react-router-dom";
import {
  CACHE_TOOLTIP,
  LABELS,
  NOT_MEDICAL_ADVICE,
  ORIGIN_LABELS,
  type LabelId,
} from "../../shared/constants";
import { Icon } from "../components/icons";
import { Reveal } from "../components/Reveal";

export default function HomePage() {
  return (
    <div className="container home-page">
      <section className="home-hero-grid" aria-label="Introduction">
        <div className="home-hero-copy">
          <h1>Health questions, answered gently.</h1>
          <p className="hero-sub">
            Plain-language information, checked against trusted sources, in your language.
          </p>
          <div className="home-hero-actions">
            <Link to="/chat" className="btn btn-coral-pill">
              <Icon name="sparkle" size={16} />
              Start a chat
            </Link>
            <Link to="/how-it-works" className="btn btn-lavender-pill">
              How it works
            </Link>
          </div>
        </div>

        <aside className="home-legend-card" aria-label="Confidence and origin legend">
          <div className="home-legend-pills">
            {(Object.keys(LABELS) as LabelId[]).map((id) => {
              const item = LABELS[id];
              return (
                <div
                  key={id}
                  className="home-legend-pill"
                  style={{
                    background: `var(--label-${id}-soft)`,
                    color: `var(--label-${id})`,
                    borderColor: `rgba(42, 40, 51, 0.12)`,
                  }}
                  title={item.meaning}
                >
                  <span className="home-legend-pill-left">
                    <Icon name={item.icon} size={15} />
                    <span>{item.title}</span>
                  </span>
                  <span
                    className="home-legend-dot"
                    style={{ background: `var(--label-${id})` }}
                    aria-hidden="true"
                  />
                </div>
              );
            })}
          </div>

          <div className="home-legend-bar" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>

          <div className="home-origin-stack">
            <span className="chip chip-sage" title={CACHE_TOOLTIP}>
              <Icon name="check" size={14} />
              {ORIGIN_LABELS.cache}
            </span>
            <span className="chip chip-lavender">
              <Icon name="sparkle" size={14} />
              {ORIGIN_LABELS.fresh}
            </span>
          </div>
        </aside>
      </section>

      <section className="home-bento-grid" aria-label="Key capabilities">
        <Reveal index={0}>
          <article className="home-bento-tall card-sage" style={{ height: "100%" }}>
            <div>
              <div className="home-icon-badge" style={{ marginBottom: "var(--s3)" }}>
                <Icon name="check" size={18} />
              </div>
              <h2 style={{ fontSize: "var(--fs-2)", marginBottom: "var(--s2)" }}>
                Checked against sources
              </h2>
              <p style={{ color: "var(--ink-2)" }}>
                Every answer shows how sure we are, with the exact passage it came from.
              </p>
            </div>

            <div className="home-bento-preview" aria-hidden="true">
              <div className="home-bento-preview-top">
                <div className="home-skeleton-line" style={{ width: "36%", background: "var(--ink-3)", opacity: 0.35 }} />
                <span
                  className="chip"
                  style={{
                    minHeight: 24,
                    padding: "2px 10px",
                    fontSize: "0.75rem",
                    background: "var(--label-green-soft)",
                    color: "var(--label-green)",
                    borderColor: "var(--label-green)",
                  }}
                >
                  Fully supports
                </span>
              </div>
              <div className="home-skeleton-line" style={{ width: "92%" }} />
              <div className="home-skeleton-line" style={{ width: "84%" }} />
              <div className="home-skeleton-line" style={{ width: "68%" }} />
            </div>
          </article>
        </Reveal>

        <div className="home-bento-stack">
          <Reveal index={1}>
            <article className="home-bento-side card-lavender">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--s2)", marginBottom: "var(--s2)" }}>
                  <Icon name="shield" size={18} />
                  <h2 style={{ fontSize: "var(--fs-2)" }}>Saved only on your device</h2>
                </div>
                <p style={{ color: "var(--ink-2)", fontSize: "var(--fs-0)" }}>
                  Chats and lab reports stay in your browser on this device, never on our server.
                </p>
              </div>
              <span className="home-icon-badge" aria-hidden="true">
                <Icon name="file" size={18} />
              </span>
            </article>
          </Reveal>

          <Reveal index={2}>
            <article className="home-bento-side card-coral">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--s2)", marginBottom: "var(--s2)" }}>
                  <Icon name="globe" size={18} />
                  <h2 style={{ fontSize: "var(--fs-2)" }}>Speak or type in 6 languages</h2>
                </div>
                <p style={{ color: "var(--ink-2)", fontSize: "var(--fs-0)" }}>
                  English, Hindi, Spanish, Bengali, Mandarin Chinese, Japanese.
                </p>
              </div>
              <span className="home-icon-badge" aria-hidden="true">
                <Icon name="mic" size={18} />
              </span>
            </article>
          </Reveal>
        </div>
      </section>

      <Reveal index={3}>
        <section className="home-closing-banner">
          <span className="home-icon-badge" aria-hidden="true">
            <Icon name="info" size={18} />
          </span>
          <div>
            <strong style={{ display: "block", fontSize: "var(--fs-1)" }}>
              Take a breath. Ask one thing at a time.
            </strong>
            <p style={{ color: "var(--ink-2)", fontSize: "var(--fs-0)", margin: 0 }}>
              {NOT_MEDICAL_ADVICE}
            </p>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
