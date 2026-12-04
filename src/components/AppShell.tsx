import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { APP_NAME, NOT_MEDICAL_ADVICE } from "../../shared/constants";
import { KeyPopover } from "../features/key/KeyPopover";
import { getUserKey, getWelcomeSeen, setWelcomeSeen } from "../lib/storage";
import { Blobs } from "./Blobs";
import { Icon } from "./icons";
import { WelcomeCard } from "./WelcomeCard";

const AUTHOR_LINKS = {
  portfolio: "https://sarvyagyaprakash.netlify.app/",
  linkedin: "https://www.linkedin.com/in/sarvyagyaprakash/",
  github: "https://github.com/SarvyagyaPrakash",
};

export function AppShell({ children }: { children: ReactNode }) {
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [hasUserKey, setHasUserKey] = useState(() => Boolean(getUserKey()));

  useEffect(() => {
    if (!getWelcomeSeen()) {
      setWelcomeOpen(true);
    }
    const syncKey = () => setHasUserKey(Boolean(getUserKey()));
    window.addEventListener("carethesis:key-changed", syncKey);
    return () => window.removeEventListener("carethesis:key-changed", syncKey);
  }, []);

  const closeWelcome = () => {
    setWelcomeSeen();
    setWelcomeOpen(false);
  };

  return (
    <>
      <Blobs />
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="wordmark">
            <svg width="42" height="42" viewBox="10 9 44 46" aria-hidden="true">
              <g style={{ isolation: "isolate" }}>
                <path d="M27.5 13C19.5 13.5 13 21 13.5 29.5C14 37.5 20.5 42 26.5 41.5C29.5 41.2 28.5 34.5 29 30.5C29.8 25.5 35.5 23 35.5 18.5C35.5 14.5 31.5 12.7 27.5 13Z" fill="#FFB7B2" fillOpacity="0.88" />
                <path d="M36.5 11.5C30.5 11.5 28 16.5 28.5 21.5C29.2 26.5 35.5 28.5 37.5 33.5C39.2 37.8 39 40.5 43.5 40.5C49 40.5 52 33.5 51.5 26C51 17.5 44.5 11.5 36.5 11.5Z" fill="#B9CDB9" fillOpacity="0.85" style={{ mixBlendMode: "multiply" }} />
                <path d="M23.5 35.5C19 36.5 19.5 43.5 22.5 48C26.5 53.5 35 54.5 41 50.5C46 47 47.5 40 45 35.5C42.5 31 37 35 32.5 35.5C28.5 36 26.5 34.8 23.5 35.5Z" fill="#CFC9E3" fillOpacity="0.88" style={{ mixBlendMode: "multiply" }} />
              </g>
              <circle cx="32" cy="31" r="3.6" fill="#1F1E24" />
            </svg>
            {APP_NAME}
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className="nav-link">
              Home
            </NavLink>
            <NavLink to="/chat" className="nav-link">
              Chat
            </NavLink>
            <NavLink to="/how-it-works" className="nav-link">
              How it works
            </NavLink>
            <NavLink to="/dashboard" className="nav-link">
              Dashboard
            </NavLink>
            <button
              type="button"
              className="icon-btn"
              aria-label="Use your own Groq or Hugging Face API key"
              title="Own Groq / HF API key (optional)"
              onClick={() => setKeyOpen(true)}
            >
              <Icon name="key" size={18} />
              {hasUserKey && <span className="icon-dot" aria-hidden="true" />}
            </button>
            {import.meta.env.DEV && (
              <NavLink to="/design" className="nav-link">
                Design
              </NavLink>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label="How Carethesis works and privacy summary"
              title="Welcome & legend"
              onClick={() => setWelcomeOpen(true)}
            >
              ?
            </button>
          </nav>
        </div>
      </header>

      <main id="main-content">{children}</main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p>
            Information from MedlinePlus.gov (U.S. National Library of Medicine).{" "}
            <Link to="/how-it-works">How it works</Link>
          </p>
          <p style={{ fontWeight: 600 }}>{NOT_MEDICAL_ADVICE}</p>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", paddingTop: "var(--s2)" }}>
            <span>
              Made by{" "}
              <a
                href={AUTHOR_LINKS.portfolio}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontWeight: 600 }}
              >
                Sarvyagya Prakash
              </a>
            </span>
            <a
              href={AUTHOR_LINKS.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="chip"
              aria-label="Sarvyagya Prakash on LinkedIn (opens in new tab)"
              style={{ textDecoration: "none", padding: "4px 10px", fontSize: "0.82rem" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
              </svg>
              LinkedIn
            </a>
            <a
              href={AUTHOR_LINKS.github}
              target="_blank"
              rel="noopener noreferrer"
              className="chip"
              aria-label="Sarvyagya Prakash on GitHub (opens in new tab)"
              style={{ textDecoration: "none", padding: "4px 10px", fontSize: "0.82rem" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
              </svg>
              GitHub
            </a>
          </div>
        </div>
      </footer>

      <WelcomeCard open={welcomeOpen} onClose={closeWelcome} />
      <KeyPopover
        open={keyOpen}
        onClose={() => setKeyOpen(false)}
        onChanged={() => setHasUserKey(Boolean(getUserKey()))}
      />
    </>
  );
}
