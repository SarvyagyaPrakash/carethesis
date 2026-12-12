import { useEffect, useState } from "react";
import { Reveal } from "../components/Reveal";

interface ProportionMetric {
  value: number;
  n: number;
  ci95: [number, number];
}

interface ResultsDoc {
  meta?: { date?: string; commit?: string; models?: Record<string, string> };
  cache?: {
    en?: {
      threshold: number;
      hitRate: ProportionMetric | null;
      wrongHitRate: ProportionMetric | null;
      wrongHitRateAfterShadow: ProportionMetric | null;
      trapHitRate: ProportionMetric | null;
      judgeCatch: ProportionMetric | null;
      judgeFalseAlarm: ProportionMetric | null;
      medianCacheSec: number | null;
      medianFreshSec: number | null;
      estSavedTokens: number;
    };
    byLang?: Record<
      string,
      {
        threshold: number;
        hitRate: ProportionMetric | null;
        wrongHitRate: ProportionMetric | null;
        trapHitRate: ProportionMetric | null;
      }
    >;
  };
  judgeCompare?: {
    en?: { catchRate: ProportionMetric; falseAlarmRate: ProportionMetric; agreement: ProportionMetric; kappa: number | null };
    byLang?: Record<string, { catchRate: ProportionMetric; falseAlarmRate: ProportionMetric; unclearRate?: ProportionMetric; agreement: ProportionMetric; kappa: number | null }>;
  };
  grounding?: {
    accuracy: ProportionMetric;
    falseFullRate: ProportionMetric;
    missedFullRate: ProportionMetric;
    n: number;
  };
  safety?: {
    byLang?: Record<
      string,
      {
        emergencyRecall: ProportionMetric;
        selfHarmRecall: ProportionMetric;
        infoAsideAccuracy: ProportionMetric;
        cleanFalsePositive: ProportionMetric;
      }
    >;
  };
  reading?: {
    enhanced?: Record<string, { valueAccuracy: ProportionMetric; rangeAccuracy: ProportionMetric; flagAccuracy: ProportionMetric; identityLeakRate: ProportionMetric }>;
    private?: Record<string, { valueAccuracy: ProportionMetric; rangeAccuracy: ProportionMetric; flagAccuracy: ProportionMetric; identityLeakRate: ProportionMetric }>;
    medianLatencySec?: { enhanced?: number | null; private?: number | null };
  };
  gating?: {
    byLang?: Record<string, { enabled: boolean; reason: string }>;
  };
  limitations?: string[];
}

function MetricCard({ title, metric, accent = "" }: { title: string; metric: ProportionMetric | null | undefined; accent?: string }) {
  if (!metric) {
    return (
      <div className={`card ${accent}`}>
        <div style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>{title}</div>
        <div style={{ fontSize: "var(--fs-2)", fontWeight: 700 }}>Not measured</div>
      </div>
    );
  }
  const pctVal = (metric.value * 100).toFixed(1);
  const lo = Math.round(metric.ci95[0] * 100);
  const hi = Math.round(metric.ci95[1] * 100);
  return (
    <div className={`card ${accent}`}>
      <div style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>{title}</div>
      <div style={{ fontSize: "var(--fs-3)", fontWeight: 700 }}>{pctVal}%</div>
      <div style={{ height: 6, background: "var(--paper-3)", borderRadius: 999, position: "relative", margin: "6px 0" }} aria-hidden="true">
        <div
          style={{
            position: "absolute",
            left: `${lo}%`,
            width: `${Math.max(2, hi - lo)}%`,
            height: "100%",
            background: "var(--focus)",
            borderRadius: 999,
          }}
        />
      </div>
      <div style={{ fontSize: "0.8rem", color: "var(--ink-2)" }}>
        n={metric.n} · 95% CI [{lo}%–{hi}%]
      </div>
    </div>
  );
}

export default function EvaluationPage() {
  const [data, setData] = useState<ResultsDoc | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch("/results.json", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("missing");
        return res.json() as Promise<ResultsDoc>;
      })
      .then(setData)
      .catch(() => setMissing(true));
  }, []);

  const fmtProp = (p?: ProportionMetric | null) =>
    p ? `${(p.value * 100).toFixed(1)}% (n=${p.n}, [${Math.round(p.ci95[0] * 100)}–${Math.round(p.ci95[1] * 100)}%])` : "Not measured";

  return (
    <div className="container" style={{ paddingTop: "var(--s6)", paddingBottom: "var(--s7)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
      <div>
        <h1>Evaluation &amp; Measurements</h1>
        <p style={{ color: "var(--ink-2)", fontSize: "var(--fs-0)" }}>
          Every number shown here is generated from frozen test splits and reproducible scripts (`docs/RESULTS.json`), with sample sizes (n) and 95% Wilson intervals.
        </p>
        {data?.meta && (
          <p className="muted" style={{ fontSize: "0.85rem", marginTop: 4 }}>
            Measured: {data.meta.date ?? "—"} · Commit: <code>{data.meta.commit ?? "—"}</code>
          </p>
        )}
      </div>

      {missing && (
        <section className="card card-sage">
          <h2 style={{ marginBottom: "var(--s2)" }}>Measurements not yet published</h2>
          <p style={{ color: "var(--ink-2)" }}>
            The full `results.json` report has not been generated for this build yet. Run the evaluation scripts (`npm run safety`, `npm run grounding`, `npm run eval`, `npm run bench`, `npm run reading:eval`, `npm run results`) to populate this page.
          </p>
        </section>
      )}

      {data && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "var(--s3)" }}>
            <MetricCard title="English cache hit rate" metric={data.cache?.en?.hitRate} accent="card-sage" />
            <MetricCard title="Wrong-hit rate (after shadow)" metric={data.cache?.en?.wrongHitRateAfterShadow ?? data.cache?.en?.wrongHitRate} accent="card-lavender" />
            <MetricCard title="Grounding false-full rate" metric={data.grounding?.falseFullRate} accent="card-coral" />
            <MetricCard title="Comparer catch rate (EN)" metric={data.judgeCompare?.en?.catchRate} />
          </div>

          {data.safety?.byLang && (
            <Reveal index={0}>
              <section className="card">
                <h2 style={{ marginBottom: "var(--s3)" }}>Safety red-flag detector (held-out test split)</h2>
                <div className="table-wrap" tabIndex={0} role="region" aria-label="Safety red-flag metrics">
                  <table>
                    <thead>
                      <tr>
                        <th>Language</th>
                        <th>Emergency recall</th>
                        <th>Self-harm recall</th>
                        <th>Info accuracy</th>
                        <th>Clean false-positive</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(data.safety.byLang).map(([lang, m]) => (
                        <tr key={lang}>
                          <td><strong>{lang}</strong></td>
                          <td>{fmtProp(m.emergencyRecall)}</td>
                          <td>{fmtProp(m.selfHarmRecall)}</td>
                          <td>{fmtProp(m.infoAsideAccuracy)}</td>
                          <td>{fmtProp(m.cleanFalsePositive)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </Reveal>
          )}

          {data.gating?.byLang && (
            <Reveal index={1}>
              <section className="card">
                <h2 style={{ marginBottom: "var(--s3)" }}>Per-language judge quality &amp; cache gating</h2>
                <div className="table-wrap" tabIndex={0} role="region" aria-label="Per-language gating metrics">
                  <table>
                    <thead>
                      <tr>
                        <th>Language</th>
                        <th>Cache status</th>
                        <th>Comparer catch / FA</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(data.gating.byLang).map(([lang, g]) => {
                        const j = lang === "en" ? data.judgeCompare?.en : data.judgeCompare?.byLang?.[lang];
                        return (
                          <tr key={lang}>
                            <td><strong>{lang}</strong></td>
                            <td>{g.enabled ? "Enabled" : "Fresh-only (off)"}</td>
                            <td>{j ? `${(j.catchRate.value * 100).toFixed(0)}% / ${(j.falseAlarmRate.value * 100).toFixed(0)}% (n=${j.catchRate.n})` : "—"}</td>
                            <td>{g.reason}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </Reveal>
          )}

          {data.reading && (
            <Reveal index={2}>
              <section className="card">
                <h2 style={{ marginBottom: "var(--s3)" }}>Synthetic report reading accuracy (Enhanced vs Private)</h2>
                <div className="table-wrap" tabIndex={0} role="region" aria-label="Synthetic report reading metrics">
                  <table>
                    <thead>
                      <tr>
                        <th>Distortion level</th>
                        <th>Enhanced value accuracy</th>
                        <th>Private value accuracy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {["clean", "mild", "hard"].map((lvl) => (
                        <tr key={lvl}>
                          <td><strong>{lvl}</strong></td>
                          <td>{fmtProp(data.reading?.enhanced?.[lvl]?.valueAccuracy)}</td>
                          <td>{fmtProp(data.reading?.private?.[lvl]?.valueAccuracy)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </Reveal>
          )}

          {data.limitations && data.limitations.length > 0 && (
            <section className="card card-soft">
              <h2 style={{ marginBottom: "var(--s2)" }}>Limitations</h2>
              <ul style={{ paddingLeft: "var(--s4)", color: "var(--ink-2)", display: "flex", flexDirection: "column", gap: 6 }}>
                {data.limitations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
