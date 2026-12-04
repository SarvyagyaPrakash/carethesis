import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { APP_NAME, NOT_MEDICAL_ADVICE } from "../../shared/constants";
import { getWelcomeSeen, setWelcomeSeen } from "../lib/storage";
import { Blobs } from "./Blobs";
import { WelcomeCard } from "./WelcomeCard";

export function AppShell({ children }: { children: ReactNode }) {
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  useEffect(() => {
    if (!getWelcomeSeen()) {
      setWelcomeOpen(true);
    }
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
            {APP_NAME}
            <span className="wordmark-dot" aria-hidden="true" />
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className="nav-link">
              Home
            </NavLink>
            <NavLink to="/how-it-works" className="nav-link">
              How it works
            </NavLink>
            <NavLink to="/dashboard" className="nav-link">
              Dashboard
            </NavLink>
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
        </div>
      </footer>

      <WelcomeCard open={welcomeOpen} onClose={closeWelcome} />
    </>
  );
}
