interface ProgressRingProps {
  percent: number;
  label: string;
  sublabel?: string;
}

export function ProgressRing({ percent, label, sublabel }: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 18;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="progress-ring-card" role="status" aria-live="polite">
      <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
        <circle
          cx="23"
          cy="23"
          r={r}
          fill="none"
          stroke="rgba(42, 40, 51, 0.12)"
          strokeWidth="4"
        />
        <circle
          cx="23"
          cy="23"
          r={r}
          fill="none"
          stroke="#1E7B3A"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 23 23)"
          style={{ transition: "stroke-dashoffset 220ms ease" }}
        />
        <text
          x="23"
          y="27"
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#2A2833"
        >
          {clamped}%
        </text>
      </svg>
      <div>
        <div style={{ fontWeight: 600, fontSize: "var(--fs-0)" }}>{label}</div>
        {sublabel && (
          <div className="muted" style={{ fontSize: "0.82rem" }}>
            {sublabel}
          </div>
        )}
      </div>
    </div>
  );
}
