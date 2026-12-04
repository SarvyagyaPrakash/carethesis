import { useCallback, useEffect, useState } from "react";
import { LABELS, type LabelId } from "../../shared/constants";
import type { StatsResponse, SweepPoint } from "../../shared/types";
import { Icon } from "../components/icons";
import { fetchStats } from "../lib/api";

function pct(v: number | null): string {
  return v === null ? "—" : `${(v * 100).toFixed(1)}%`;
}

function SweepChart({
  sweep,
  chosen,
}: {
  sweep: SweepPoint[];
  chosen: number;
}) {
  if (sweep.length === 0) {
    return <p style={{ color: "var(--ink-2)" }}>Run the benchmark to see the threshold sweep.</p>;
  }

  const w = 540;
  const h = 210;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 32;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const minX = sweep[0].threshold;
  const maxX = sweep[sweep.length - 1].threshold;
  const xFor = (t: number) =>
    maxX === minX ? padL : padL + ((t - minX) / (maxX - minX)) * plotW;
  const yFor = (r: number | null) => padT + (1 - (r ?? 0)) * plotH;

  const hitPoints = sweep.map((p) => `${xFor(p.threshold)},${yFor(p.hitRate)}`).join(" ");
  const wrongPoints = sweep.map((p) => `${xFor(p.threshold)},${yFor(p.wrongHitRate)}`).join(" ");
  const chosenX = xFor(chosen);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: "100%", maxWidth: w, height: "auto", display: "block" }}
      role="img"
      aria-label="Threshold sweep chart showing hit rate and wrong-hit rate"
    >
      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--line)" />
      <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="var(--line)" />
      <line
        x1={chosenX}
        y1={padT}
        x2={chosenX}
        y2={padT + plotH}
        stroke="var(--focus)"
        strokeDasharray="4 4"
      />
      <polyline fill="none" stroke="var(--label-green)" strokeWidth="2.5" points={hitPoints} />
      <polyline fill="none" stroke="var(--label-red)" strokeWidth="2.5" points={wrongPoints} />
      <text x={padL} y={h - 8} fontSize="11" fill="var(--ink-2)">
        {minX.toFixed(2)}
      </text>
      <text x={chosenX - 14} y={padT + 12} fontSize="11" fill="var(--focus)">
        {chosen.toFixed(2)}
      </text>
      <text x={padL + plotW - 28} y={h - 8} fontSize="11" fill="var(--ink-2)">
        {maxX.toFixed(2)}
      </text>
    </svg>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchStats(30)
      .then(setStats)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load stats"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const maxLabelCount = stats
    ? Math.max(1, ...Object.values(stats.labelCounts))
    : 1;

  return (
    <div
      className="container"
      style={{ paddingTop: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}
    >
      <div>
        <h1>Dashboard</h1>
        <p style={{ color: "var(--ink-2)", fontSize: "var(--fs-0)" }}>
          Aggregated metrics only (no questions or answers logged). Benchmark & eval numbers come from test questions.
        </p>
      </div>

      {error && <div className="emergency-strip">{error}</div>}
      {!stats && !error && <p>Loading dashboard…</p>}

      {stats && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "var(--s3)" }}>
            <div className="card card-sage">
              <div style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>Cache hit rate</div>
              <div style={{ fontSize: "var(--fs-3)", fontWeight: 700 }}>{pct(stats.hitRate)}</div>
              <div style={{ fontSize: "0.82rem", color: "var(--ink-2)" }}>
                {stats.requests.cacheHits} hits / {stats.requests.cacheHits + stats.requests.fresh} quick
              </div>
            </div>

            <div className="card card-lavender">
              <div style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>Wrong-hit rate (audit)</div>
              <div style={{ fontSize: "var(--fs-3)", fontWeight: 700 }}>
                {stats.cache.audited > 0
                  ? pct(stats.cache.auditFailed / stats.cache.audited)
                  : "—"}
              </div>
              <div style={{ fontSize: "0.82rem", color: "var(--ink-2)" }}>
                n={stats.cache.audited} audited ({stats.cache.auditFailed} failed)
              </div>
            </div>

            <div className="card">
              <div style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>Avg latency (cache vs fresh)</div>
              <div style={{ fontSize: "var(--fs-2)", fontWeight: 700 }}>
                {stats.avgCacheMs !== null ? `${Math.round(stats.avgCacheMs)} ms` : "—"} vs{" "}
                {stats.avgFreshMs !== null ? `${Math.round(stats.avgFreshMs)} ms` : "—"}
              </div>
              <div style={{ fontSize: "0.82rem", color: "var(--ink-2)" }}>
                Threshold: {stats.cache.threshold}
              </div>
            </div>

            <div className="card card-coral">
              <div style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>Estimated tokens saved</div>
              <div style={{ fontSize: "var(--fs-3)", fontWeight: 700 }}>
                {stats.estSavedTokens.toLocaleString()}
              </div>
              <div style={{ fontSize: "0.82rem", color: "var(--ink-2)" }}>
                Cache entries: {stats.cache.size}
              </div>
            </div>
          </div>

          <section className="card">
            <h2 style={{ marginBottom: "var(--s2)" }}>Threshold sweep</h2>
            {stats.latestBenchmark ? (
              <>
                <p style={{ fontSize: "var(--fs-0)", color: "var(--ink-2)", marginBottom: "var(--s3)" }}>
                  Run {stats.latestBenchmark.runId} · Green = hit rate, Red = wrong-hit rate, dashed = chosen ({stats.latestBenchmark.chosenThreshold})
                </p>
                <SweepChart
                  sweep={stats.latestBenchmark.sweep}
                  chosen={stats.latestBenchmark.chosenThreshold}
                />
              </>
            ) : (
              <p style={{ color: "var(--ink-2)" }}>Run the tests to fill this page.</p>
            )}
          </section>

          <section className="card">
            <h2 style={{ marginBottom: "var(--s2)" }}>Judge trust (test-the-tester)</h2>
            {stats.latestEval ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Scope</th>
                      <th>Pairs (n)</th>
                      <th>Catch rate</th>
                      <th>False alarm</th>
                      <th>Agreement</th>
                      <th>Kappa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[stats.latestEval, ...stats.evalByLang].map((row) => (
                      <tr key={row.runId}>
                        <td>{row.lang ?? "overall"}</td>
                        <td>{row.pairCount}</td>
                        <td>{pct(row.catchRate)}</td>
                        <td>{pct(row.falseAlarmRate)}</td>
                        <td>{pct(row.agreement)}</td>
                        <td>{row.kappa !== null ? row.kappa.toFixed(3) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: "var(--ink-2)" }}>Run the eval suite to fill this section.</p>
            )}
            <p style={{ marginTop: "var(--s2)", fontSize: "var(--fs-0)", color: "var(--ink-2)" }}>
              Judge vs human grading: n={stats.judgeVsHuman.n}, agreement={pct(stats.judgeVsHuman.agreement)}, kappa=
              {stats.judgeVsHuman.kappa !== null ? stats.judgeVsHuman.kappa.toFixed(3) : "—"}
            </p>
          </section>

          <section className="card">
            <h2 style={{ marginBottom: "var(--s3)" }}>Label distribution</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              {(Object.keys(LABELS) as LabelId[]).map((id) => {
                const count = stats.labelCounts[id];
                const widthPct = Math.round((count / maxLabelCount) * 100);
                return (
                  <div key={id} style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
                    <span style={{ minWidth: 165, display: "inline-flex", alignItems: "center", gap: 6, color: `var(--label-${id})`, fontWeight: 600 }}>
                      <Icon name={LABELS[id].icon} size={16} />
                      {LABELS[id].title}
                    </span>
                    <div style={{ flex: 1, height: 14, background: "var(--paper-2)", borderRadius: 999, overflow: "hidden" }}>
                      <div style={{ width: `${widthPct}%`, height: "100%", background: `var(--label-${id})` }} />
                    </div>
                    <span style={{ minWidth: 36, textAlign: "right" }}>{count}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
