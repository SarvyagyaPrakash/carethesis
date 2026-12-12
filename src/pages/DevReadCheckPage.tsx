import { useEffect, useRef, useState } from "react";
import type { ReadLine, ReadPageResponse } from "../../shared/types";
import { loadPdfJs } from "../features/report/ocr/pdfText";
import { preprocessCanvasForVision, type PreprocessedPageImage } from "../features/report/ocr/preprocessVision";
import { recognizeCanvas } from "../features/report/ocr/recognize";

interface TesseractCompare {
  latencyMs: number;
  wordCount: number;
  avgConfidence: number;
  text: string;
}

export default function DevReadCheckPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [docLang, setDocLang] = useState("en");
  const [prep, setPrep] = useState<PreprocessedPageImage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(ReadPageResponse & { latencyMs: number }) | null>(null);
  const [showBoxes, setShowBoxes] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const [tessLoading, setTessLoading] = useState(false);
  const [tessResult, setTessResult] = useState<TesseractCompare | null>(null);
  const prevUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  async function renderSelectedFile(selected: File, targetPage: number) {
    setLoading(true);
    setError(null);
    setResult(null);
    setTessResult(null);

    try {
      let sourceCanvas: HTMLCanvasElement;
      if (selected.type === "application/pdf" || selected.name.toLowerCase().endsWith(".pdf")) {
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await selected.arrayBuffer());
        const doc = await pdfjs.getDocument({ data }).promise;
        setTotalPages(doc.numPages);
        const clamped = Math.max(1, Math.min(targetPage, doc.numPages));
        setPageNum(clamped);
        const page = await doc.getPage(clamped);
        const viewport = page.getViewport({ scale: 2 });
        const c = document.createElement("canvas");
        c.width = Math.round(viewport.width);
        c.height = Math.round(viewport.height);
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("Canvas context unavailable");
        await page.render({ canvasContext: ctx, viewport, canvas: c }).promise;
        sourceCanvas = c;
      } else {
        setTotalPages(1);
        setPageNum(1);
        const url = URL.createObjectURL(selected);
        try {
          const img = new Image();
          img.src = url;
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error("Could not load image"));
          });
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          const ctx = c.getContext("2d");
          if (!ctx) throw new Error("Canvas context unavailable");
          ctx.drawImage(img, 0, 0);
          sourceCanvas = c;
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      const nextPrep = await preprocessCanvasForVision(sourceCanvas);
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = nextPrep.imageUrl;
      setPrep(nextPrep);

      const form = new FormData();
      form.append("image", nextPrep.blob, "page.jpg");
      form.append("docLang", docLang);

      const t0 = performance.now();
      const res = await fetch("/api/read-page", { method: "POST", body: form });
      const latencyMs = Math.round(performance.now() - t0);
      const json = (await res.json()) as ReadPageResponse & { error?: string; message?: string };
      if (!res.ok) {
        throw new Error(json.message || json.error || `HTTP ${res.status}`);
      }
      setResult({ ...json, latencyMs });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to read page");
    } finally {
      setLoading(false);
    }
  }

  async function runTesseractCompare() {
    if (!prep) return;
    setTessLoading(true);
    try {
      const t0 = performance.now();
      const words = await recognizeCanvas(prep.canvas, "eng");
      const latencyMs = Math.round(performance.now() - t0);
      const avgConfidence =
        words.length > 0
          ? Math.round(words.reduce((acc, w) => acc + w.confidence, 0) / words.length)
          : 0;
      const sorted = [...words].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
      const rows: Array<{ cy: number; items: typeof words }> = [];
      for (const w of sorted) {
        const cy = w.box.y + w.box.h / 2;
        const row = rows.find((r) => Math.abs(r.cy - cy) <= Math.max(12, w.box.h * 0.65));
        if (row) {
          row.items.push(w);
        } else {
          rows.push({ cy, items: [w] });
        }
      }
      const groupedText = rows
        .map((r) => r.items.sort((a, b) => a.box.x - b.box.x).map((w) => w.text).join(" "))
        .join("\n");
      setTessResult({
        latencyMs,
        wordCount: words.length,
        avgConfidence,
        text: groupedText,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tesseract failed");
    } finally {
      setTessLoading(false);
    }
  }

  return (
    <div className="container" style={{ paddingTop: "var(--s6)", paddingBottom: "var(--s8)" }}>
      <div className="card" style={{ marginBottom: "var(--s5)" }}>
        <h1 style={{ marginBottom: "var(--s2)" }}>Dev · Vision Read Check</h1>
        <p className="muted" style={{ marginBottom: "var(--s4)" }}>
          Test <code>/api/read-page</code> preprocessing, line extraction, bounding boxes, and compare side-by-side with Tesseract.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s3)", alignItems: "center" }}>
          <input
            type="file"
            accept="image/*,application/pdf"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f) void renderSelectedFile(f, 1);
            }}
          />
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span className="muted">Lang:</span>
            <select value={docLang} onChange={(e) => setDocLang(e.target.value)}>
              <option value="en">en</option>
              <option value="hi">hi</option>
              <option value="es">es</option>
              <option value="bn">bn</option>
              <option value="ta">ta</option>
              <option value="ar">ar</option>
            </select>
          </label>
          {totalPages > 1 && (
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span className="muted">Page:</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageNum}
                onChange={(e) => {
                  const p = Number(e.target.value) || 1;
                  setPageNum(p);
                  if (file) void renderSelectedFile(file, p);
                }}
                style={{ width: 64 }}
              />
              <span className="muted">/ {totalPages}</span>
            </label>
          )}
          {file && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading}
              onClick={() => void renderSelectedFile(file, pageNum)}
            >
              {loading ? "Reading…" : "Re-run /api/read-page"}
            </button>
          )}
          {prep && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={tessLoading}
              onClick={() => void runTesseractCompare()}
            >
              {tessLoading ? "Running Tesseract…" : "Compare with Tesseract"}
            </button>
          )}
        </div>

        {prep && (
          <p className="muted" style={{ marginTop: "var(--s3)", fontSize: "var(--fs-sm)" }}>
            Preprocessed: {prep.width}×{prep.height}px · JPEG q={prep.quality} · {(prep.blob.size / 1024).toFixed(1)} KB ·
            deskew={prep.angleDeg === 0 ? "none" : `${prep.angleDeg}°`}
          </p>
        )}

        {error && (
          <div style={{ marginTop: "var(--s3)", color: "var(--danger, #b42318)" }}>
            Error: {error}
          </div>
        )}
      </div>

      {result && (
        <div className="card" style={{ marginBottom: "var(--s5)" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)" }}>
              <span><strong>Provider:</strong> {result.provider}</span>
              <span><strong>Model:</strong> <code>{result.model}</code></span>
              <span><strong>Latency:</strong> {result.latencyMs} ms</span>
              <span><strong>Legibility:</strong> {result.legibility}</span>
              <span><strong>Species:</strong> {result.patientSpecies}</span>
              <span><strong>Lines:</strong> {result.lines.length}</span>
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input type="checkbox" checked={showBoxes} onChange={(e) => setShowBoxes(e.target.checked)} />
              <span>Show boxes</span>
            </label>
          </div>
        </div>
      )}

      {(prep || result) && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(300px, 1fr) minmax(300px, 1fr)", gap: "var(--s5)", alignItems: "start" }}>
          {prep && (
            <div className="card">
              <h2 style={{ marginBottom: "var(--s3)" }}>Page Image</h2>
              <div style={{ position: "relative", width: "100%", border: "1px solid var(--border)" }}>
                <img
                  src={prep.imageUrl}
                  alt="Preprocessed page"
                  style={{ display: "block", width: "100%", height: "auto" }}
                />
                {showBoxes && result && (
                  <svg
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
                  >
                    {result.lines.map((line, i) => {
                      if (!line.box) return null;
                      const [x1, y1, x2, y2] = line.box;
                      const active = hoveredIdx === i;
                      return (
                        <rect
                          key={i}
                          x={x1}
                          y={y1}
                          width={Math.max(1, x2 - x1)}
                          height={Math.max(1, y2 - y1)}
                          fill={active ? "rgba(22, 163, 74, 0.22)" : "rgba(37, 99, 235, 0.10)"}
                          stroke={active ? "#16a34a" : "#2563eb"}
                          strokeWidth={active ? 4 : 2}
                        />
                      );
                    })}
                  </svg>
                )}
              </div>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
            {result && (
              <div className="card" style={{ maxHeight: "70vh", overflow: "auto" }}>
                <h2 style={{ marginBottom: "var(--s3)" }}>Vision Lines ({result.lines.length})</h2>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--fs-sm)" }}>
                  <thead>
                    <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border)" }}>
                      <th style={{ padding: "6px 8px" }}>Kind</th>
                      <th style={{ padding: "6px 8px" }}>Text</th>
                      <th style={{ padding: "6px 8px" }}>Box</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.lines.map((line: ReadLine, i: number) => (
                      <tr
                        key={i}
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        style={{
                          borderBottom: "1px solid var(--border)",
                          background: hoveredIdx === i ? "rgba(22, 163, 74, 0.08)" : undefined,
                        }}
                      >
                        <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}><code>{line.kind}</code></td>
                        <td style={{ padding: "6px 8px" }}>{line.text}</td>
                        <td style={{ padding: "6px 8px", whiteSpace: "nowrap", fontFamily: "monospace" }}>
                          {line.box ? line.box.join(",") : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tessResult && (
              <div className="card">
                <h2 style={{ marginBottom: "var(--s2)" }}>Tesseract Comparison</h2>
                <p className="muted" style={{ marginBottom: "var(--s3)", fontSize: "var(--fs-sm)" }}>
                  Latency: {tessResult.latencyMs} ms · Words: {tessResult.wordCount} · Avg confidence: {tessResult.avgConfidence}%
                </p>
                <pre style={{ whiteSpace: "pre-wrap", fontSize: "var(--fs-sm)", maxHeight: "35vh", overflow: "auto" }}>
                  {tessResult.text || "(no text extracted)"}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
