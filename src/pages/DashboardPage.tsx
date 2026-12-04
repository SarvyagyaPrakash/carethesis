import { useCallback, useEffect, useState } from "react";
import { LABELS, type LabelId } from "../../shared/constants";
import type { StatsResponse, SweepPoint } from "../../shared/types";
import { Icon } from "../components/icons";
import { adminApi, fetchStats } from "../lib/api";
import { getAdminToken, setAdminToken } from "../lib/storage";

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

  const [adminOpen, setAdminOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState(() => getAdminToken());
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [thresholdVal, setThresholdVal] = useState("0.88");
  const [gradeItems, setGradeItems] = useState<
    Array<{ id: string; lang: string; question: string; answer: string }>
  >([]);

  const load = useCallback(() => {
    fetchStats(30)
      .then((d) => {
        setStats(d);
        setThresholdVal(String(d.cache.threshold));
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load stats"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const runAdmin = async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    setAdminMsg(`${label}…`);
    try {
      setAdminToken(tokenInput.trim());
      await fn();
      load();
    } catch (e: unknown) {
      setAdminMsg(e instanceof Error ? e.message : "Admin action failed");
    } finally {
      setBusy(false);
    }
  };

  const handleBenchmarkFile = async (file: File) => {
    await runAdmin("Running benchmark", async () => {
      const items = JSON.parse(await file.text()) as Array<{ role: "seed" | "probe" }>;
      const runId = `bench-${Date.now()}`;
      await adminApi.resetCache();
      const seeds = items.filter((i) => i.role === "seed");
      const probes = items.filter((i) => i.role === "probe");

      for (let i = 0; i < seeds.length; i += 4) {
        setAdminMsg(`Seeding ${Math.min(i + 4, seeds.length)}/${seeds.length}…`);
        await adminApi.benchRun(runId, seeds.slice(i, i + 4));
      }
      setAdminMsg("Waiting 10s for Vectorize…");
      await new Promise((r) => setTimeout(r, 10_000));
      for (let i = 0; i < probes.length; i += 4) {
        setAdminMsg(`Probing ${Math.min(i + 4, probes.length)}/${probes.length}…`);
        await adminApi.benchRun(runId, probes.slice(i, i + 4));
      }
      await adminApi.benchFinish(runId);
      setAdminMsg(`Benchmark ${runId} complete.`);
    });
  };

  const maxLabelCount = stats
    ? Math.max(1, ...Object.values(stats.labelCounts))
    : 1;

  return (
    <div
      className="container"
      style={{ paddingTop: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--s2)" }}>
        <div>
          <h1>Dashboard</h1>
          <p style={{ color: "var(--ink-2)", fontSize: "var(--fs-0)" }}>
            Aggregated metrics only (no questions or answers logged). Benchmark & eval numbers come from test questions.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setAdminOpen((v) => !v)}
        >
          <Icon name="key" size={16} />
          Admin
        </button>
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

      {adminOpen && (
        <section className="card card-soft" style={{ display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          <h2>Admin tools</h2>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span>Admin token (stored in sessionStorage)</span>
            <input
              type="password"
              className="input"
              value={tokenInput}
              onChange={(e) => {
                setTokenInput(e.target.value);
                setAdminToken(e.target.value.trim());
              }}
              placeholder="Paste ADMIN_TOKEN"
            />
          </label>

          {adminMsg && <p role="status" style={{ fontWeight: 600 }}>{adminMsg}</p>}

          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() =>
                void runAdmin("Running audit batch", async () => {
                  const res = await adminApi.runAudit(5);
                  setAdminMsg(`Audited ${res.audited}: ${res.passed} pass, ${res.failed} fail, ${res.unclear} unclear.`);
                })
              }
            >
              Run audit batch
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() =>
                void runAdmin("Running test-the-tester", async () => {
                  const runId = `eval-${Date.now()}`;
                  let after = 0;
                  while (true) {
                    const step = await adminApi.evalRun(runId, after, 8);
                    if (step.nextAfter === null) break;
                    after = step.nextAfter;
                  }
                  await adminApi.evalFinish(runId);
                  setAdminMsg(`Eval ${runId} complete.`);
                })
              }
            >
              Run test-the-tester
            </button>

            <label className="btn btn-secondary" style={{ cursor: "pointer" }}>
              Run benchmark JSON
              <input
                type="file"
                accept="application/json"
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void handleBenchmarkFile(f);
                }}
              />
            </label>

            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() =>
                void runAdmin("Resetting cache", async () => {
                  const res = await adminApi.resetCache();
                  setAdminMsg(`Cleared ${res.deleted} cached entries.`);
                })
              }
            >
              Reset cache
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() =>
                void runAdmin("Loading cached answers to grade", async () => {
                  const res = await adminApi.labelsNext(10);
                  setGradeItems(res.items);
                  setAdminMsg(`Loaded ${res.items.length} entries to grade.`);
                })
              }
            >
              Grade cached answers
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "var(--s2)", flexWrap: "wrap" }}>
            <input
              type="number"
              step="0.01"
              min="0.5"
              max="0.99"
              className="input"
              style={{ width: 110 }}
              value={thresholdVal}
              onChange={(e) => setThresholdVal(e.target.value)}
              aria-label="Cache similarity threshold"
            />
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() =>
                void runAdmin("Updating threshold", async () => {
                  const res = await adminApi.setThreshold(Number(thresholdVal));
                  setAdminMsg(`Threshold updated to ${res.threshold}.`);
                })
              }
            >
              Set threshold
            </button>
          </div>

          {gradeItems.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              {gradeItems.map((item) => (
                <div key={item.id} className="card" style={{ padding: "var(--s3)" }}>
                  <strong>{item.question}</strong>
                  <p style={{ margin: "6px 0", fontSize: "var(--fs-0)" }}>{item.answer}</p>
                  <div style={{ display: "flex", gap: "var(--s2)" }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        void runAdmin("Saving grade", async () => {
                          await adminApi.saveLabel(item.id, "ok");
                          setGradeItems((prev) => prev.filter((x) => x.id !== item.id));
                        })
                      }
                    >
                      OK
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() =>
                        void runAdmin("Saving grade", async () => {
                          await adminApi.saveLabel(item.id, "bad");
                          setGradeItems((prev) => prev.filter((x) => x.id !== item.id));
                        })
                      }
                    >
                      Bad
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
