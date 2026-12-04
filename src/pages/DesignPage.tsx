import { LABELS, type LabelId } from "../../shared/constants";
import { Icon } from "../components/icons";
import { Reveal } from "../components/Reveal";

const SWATCHES = [
  { name: "Paper", varName: "--paper", hex: "#FDFCF8" },
  { name: "Paper 2", varName: "--paper-2", hex: "#F8F6EF" },
  { name: "Coral", varName: "--coral", hex: "#FFB7B2" },
  { name: "Sage", varName: "--sage", hex: "#E8EFE8" },
  { name: "Lavender", varName: "--lavender", hex: "#EFEDF4" },
  { name: "Ink", varName: "--ink", hex: "#2A2833" },
];

export default function DesignPage() {
  return (
    <div className="container" style={{ paddingTop: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
      <h1>Soft Air Design System (dev only)</h1>

      <section className="card">
        <h2 style={{ marginBottom: "var(--s3)" }}>Colour Swatches</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "var(--s3)" }}>
          {SWATCHES.map((s) => (
            <div key={s.name} style={{ border: "1px solid var(--line)", borderRadius: "var(--r-s)", overflow: "hidden" }}>
              <div style={{ height: 56, background: `var(${s.varName})` }} />
              <div style={{ padding: "var(--s2)", fontSize: "var(--fs-0)" }}>
                <strong>{s.name}</strong>
                <div style={{ color: "var(--ink-3)" }}>{s.hex}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginBottom: "var(--s3)" }}>Type Scale</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          <div style={{ fontSize: "var(--fs-4)", fontFamily: "var(--font-display)", fontWeight: 600 }}>Hero Display (--fs-4)</div>
          <div style={{ fontSize: "var(--fs-3)", fontFamily: "var(--font-display)", fontWeight: 600 }}>Section Heading (--fs-3)</div>
          <div style={{ fontSize: "var(--fs-2)" }}>Subtitle (--fs-2)</div>
          <div style={{ fontSize: "var(--fs-1)" }}>Body Copy (--fs-1)</div>
          <div style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>Caption / Meta (--fs-0)</div>
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginBottom: "var(--s3)" }}>Buttons & Chips</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s3)", alignItems: "center" }}>
          <button className="btn btn-primary" type="button">Primary Coral</button>
          <button className="btn btn-secondary" type="button">Secondary Lavender</button>
          <button className="btn btn-ghost" type="button">Ghost</button>
          <span className="chip chip-sage"><Icon name="shield" size={16} /> Sage Chip</span>
          <span className="chip chip-lavender"><Icon name="sparkle" size={16} /> Lavender Chip</span>
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginBottom: "var(--s3)" }}>Label Frames</h2>
        <div style={{ display: "grid", gap: "var(--s3)" }}>
          {(Object.keys(LABELS) as LabelId[]).map((id) => {
            const item = LABELS[id];
            return (
              <div
                key={id}
                className="answer-card"
                style={{
                  borderColor: `var(--label-${id})`,
                  background: `var(--label-${id}-soft)`,
                }}
              >
                <div className="answer-badge" style={{ color: `var(--label-${id})` }}>
                  <Icon name={item.icon} size={18} /> {item.title}
                </div>
                <p>{item.meaning}</p>
              </div>
            );
          })}
        </div>
      </section>

      <Reveal index={0}>
        <section className="card card-sage">
          <h2>Reveal Demo</h2>
          <p>Scroll-triggered gentle reveal with shared IntersectionObserver.</p>
        </section>
      </Reveal>
    </div>
  );
}
