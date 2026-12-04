import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="container" style={{ paddingTop: "var(--s8)", textAlign: "center" }}>
      <div className="card" style={{ maxWidth: 460, margin: "0 auto", display: "flex", flexDirection: "column", gap: "var(--s3)", alignItems: "center" }}>
        <h1>Page not found</h1>
        <p style={{ color: "var(--ink-2)" }}>We couldn&apos;t find the page you were looking for.</p>
        <Link to="/" className="btn btn-primary">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
