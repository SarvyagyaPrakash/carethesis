import { APP_NAME, APP_TAGLINE } from "../../shared/constants";

export default function OgPage() {
  return (
    <div
      style={{
        width: 1200,
        height: 630,
        background: "#FDFCF8",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "72px 84px",
        gap: 28,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: -120,
          top: -80,
          width: 460,
          height: 460,
          borderRadius: "50%",
          background: "#E8EFE8",
          opacity: 0.75,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 120,
          bottom: -140,
          width: 380,
          height: 380,
          borderRadius: "50%",
          background: "#EFEDF4",
          opacity: 0.8,
        }}
      />

      <div style={{ display: "flex", alignItems: "center", gap: 18, zIndex: 1 }}>
        <svg width="64" height="64" viewBox="10 9 44 46" aria-hidden="true">
          <path d="M27.5 13C19.5 13.5 13 21 13.5 29.5C14 37.5 20.5 42 26.5 41.5C29.5 41.2 28.5 34.5 29 30.5C29.8 25.5 35.5 23 35.5 18.5C35.5 14.5 31.5 12.7 27.5 13Z" fill="#FFB7B2" />
          <path d="M36.5 11.5C30.5 11.5 28 16.5 28.5 21.5C29.2 26.5 35.5 28.5 37.5 33.5C39.2 37.8 39 40.5 43.5 40.5C49 40.5 52 33.5 51.5 26C51 17.5 44.5 11.5 36.5 11.5Z" fill="#B9CDB9" />
          <path d="M23.5 35.5C19 36.5 19.5 43.5 22.5 48C26.5 53.5 35 54.5 41 50.5C46 47 47.5 40 45 35.5C42.5 31 37 35 32.5 35.5C28.5 36 26.5 34.8 23.5 35.5Z" fill="#CFC9E3" />
          <circle cx="32" cy="31" r="3.6" fill="#1F1E24" />
        </svg>
        <span style={{ fontSize: 42, fontWeight: 700, color: "#2A2833" }}>{APP_NAME}</span>
      </div>

      <h1 style={{ fontSize: 58, lineHeight: 1.1, maxWidth: 820, color: "#2A2833", zIndex: 1 }}>
        Health questions, answered gently.
      </h1>
      <p style={{ fontSize: 28, color: "#4B4958", maxWidth: 780, zIndex: 1 }}>{APP_TAGLINE}</p>

      <div style={{ display: "flex", gap: 16, zIndex: 1 }}>
        <span className="chip chip-sage" style={{ fontSize: 20, padding: "10px 20px" }}>
          Completely sure
        </span>
        <span className="chip" style={{ fontSize: 20, padding: "10px 20px", background: "#E8F0FE", color: "#1A5FB4" }}>
          Partly sure
        </span>
        <span className="chip chip-lavender" style={{ fontSize: 20, padding: "10px 20px" }}>
          6 Languages · Private by Design
        </span>
      </div>
    </div>
  );
}
