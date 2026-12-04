import { Link } from "react-router-dom";
import { NOT_MEDICAL_ADVICE } from "../../shared/constants";
import { Icon } from "../components/icons";
import { LegendBar } from "../components/LegendBar";
import { Reveal } from "../components/Reveal";

export default function HomePage() {
  return (
    <div className="container">
      <section className="hero">
        <h1>Health questions, answered gently.</h1>
        <p className="hero-sub">
          Plain-language information, checked against trusted sources, in your language.
        </p>
        <div className="hero-actions">
          <Link to="/chat" className="btn btn-primary">
            Start a chat
          </Link>
          <Link to="/how-it-works" className="btn btn-secondary">
            How it works
          </Link>
        </div>
      </section>

      <LegendBar />

      <div className="feature-grid">
        <Reveal index={0}>
          <article className="feature-card card-sage">
            <Icon name="check" size={22} />
            <h3 style={{ fontSize: "var(--fs-2)" }}>Checked against sources</h3>
            <p>Every answer shows how sure we are, with the passage it came from.</p>
          </article>
        </Reveal>

        <Reveal index={1}>
          <article className="feature-card card-lavender">
            <Icon name="shield" size={22} />
            <h3 style={{ fontSize: "var(--fs-2)" }}>Saved only on your device</h3>
            <p>Chats and lab reports stay in your browser on this device, never on our server.</p>
          </article>
        </Reveal>

        <Reveal index={2}>
          <article className="feature-card card-coral">
            <Icon name="globe" size={22} />
            <h3 style={{ fontSize: "var(--fs-2)" }}>Speak or type in 6 languages</h3>
            <p>English, Hindi, Spanish, Bengali, Mandarin Chinese, Japanese.</p>
          </article>
        </Reveal>
      </div>

      <Reveal index={0}>
        <section className="card card-sage closing-card">
          <h2 style={{ fontSize: "var(--fs-3)" }}>Take a breath. Ask one thing at a time.</h2>
          <p style={{ color: "var(--ink-2)" }}>{NOT_MEDICAL_ADVICE}</p>
        </section>
      </Reveal>
    </div>
  );
}
