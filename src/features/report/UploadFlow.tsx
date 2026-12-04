import { useEffect, useState } from "react";
import { LANGUAGES, MAX_FILE_MB, READ_LIMITS, type LangCode } from "../../../shared/constants";
import type { ReadLine, ReadPageResponse } from "../../../shared/types";
import { embedApi } from "../../lib/api";
import type {
  DeviceSettings,
  FileRecord,
  PageRecord,
  PassageRecord,
  ReadingMode,
} from "../../storage/db";
import { mergeBoxesToLines, type WordItem } from "./chunking";
import { extractPdfTextPage, loadPdfJs } from "./ocr/pdfText";
import { preprocessCanvasForVision } from "./ocr/preprocessVision";
import { recognizeCanvas } from "./ocr/recognize";
import { ProgressRing } from "./ProgressRing";
import { groupLinesIntoPassages, mergeTileLines } from "./reportUtils";

export interface ProcessedFileBundle {
  file: FileRecord;
  pages: PageRecord[];
  passages: PassageRecord[];
  fellBackToPrivate: boolean;
}

interface UploadFlowProps {
  pendingFile: File | null;
  chatId: string;
  fileIndex: number;
  existingFileCount: number;
  nextPassageNumber: number;
  docLang: LangCode;
  settings: DeviceSettings;
  onUpdateSettings: (patch: Partial<DeviceSettings>) => Promise<void>;
  onCancel: () => void;
  onReady: (bundle: ProcessedFileBundle) => void;
}

function wordsToNormalizedLines(words: WordItem[], width: number, height: number): ReadLine[] {
  if (words.length === 0 || width <= 0 || height <= 0) return [];
  // Group words into horizontal lines by vertical midpoint.
  const sorted = [...words].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  const rows: WordItem[][] = [];
  for (const w of sorted) {
    const midY = w.box.y + w.box.h / 2;
    const match = rows.find((r) => {
      const ref = r[0];
      const refMidY = ref.box.y + ref.box.h / 2;
      return Math.abs(midY - refMidY) <= Math.max(ref.box.h, w.box.h) * 0.65;
    });
    if (match) match.push(w);
    else rows.push([w]);
  }

  return rows.map((row) => {
    row.sort((a, b) => a.box.x - b.box.x);
    const merged = mergeBoxesToLines(
      row.map((w) => w.box),
      2,
    )[0];
    const box: [number, number, number, number] | undefined = merged
      ? [
          Math.max(0, Math.min(1000, Math.round((merged.x / width) * 1000))),
          Math.max(0, Math.min(1000, Math.round((merged.y / height) * 1000))),
          Math.max(1, Math.min(1000, Math.round(((merged.x + merged.w) / width) * 1000))),
          Math.max(1, Math.min(1000, Math.round(((merged.y + merged.h) / height) * 1000))),
        ]
      : undefined;
    return {
      kind: "text" as const,
      text: row.map((w) => w.text).join(" ").trim(),
      box,
    };
  });
}

async function callReadPage(blob: Blob, docLang: string): Promise<ReadPageResponse> {
  const form = new FormData();
  form.append("image", blob, "page.jpg");
  form.append("docLang", docLang);
  const res = await fetch("/api/read-page", { method: "POST", body: form });
  if (!res.ok) {
    throw new Error(`read_page_${res.status}`);
  }
  return (await res.json()) as ReadPageResponse;
}

async function cropHalfCanvas(source: HTMLCanvasElement, half: "top" | "bottom"): Promise<HTMLCanvasElement> {
  const yStart = half === "top" ? 0 : Math.floor(source.height * 0.45);
  const yEnd = half === "top" ? Math.ceil(source.height * 0.55) : source.height;
  const h = Math.max(1, yEnd - yStart);
  const c = document.createElement("canvas");
  c.width = source.width;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.drawImage(source, 0, yStart, source.width, h, 0, 0, source.width, h);
  }
  return c;
}

export function UploadFlow({
  pendingFile,
  chatId,
  fileIndex,
  existingFileCount,
  nextPassageNumber,
  docLang,
  settings,
  onUpdateSettings,
  onCancel,
  onReady,
}: UploadFlowProps) {
  const [needsConsent, setNeedsConsent] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState("Preparing file…");
  const [subLabel, setSubLabel] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingFile) {
      setNeedsConsent(false);
      setError(null);
      return;
    }

    if (existingFileCount >= READ_LIMITS.maxFilesPerChat) {
      setError(`You can attach up to ${READ_LIMITS.maxFilesPerChat} reports per chat.`);
      return;
    }

    if (pendingFile.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`This file is larger than ${MAX_FILE_MB} MB. Please choose a smaller file.`);
      return;
    }

    if (settings.readingMode === "enhanced" && !settings.enhancedConsent) {
      setNeedsConsent(true);
      return;
    }

    void processFile(pendingFile, settings.readingMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFile]);

  async function processFile(file: File, mode: ReadingMode) {
    setNeedsConsent(false);
    setError(null);
    setProgress(5);
    setStatusLabel("Reading report…");
    setSubLabel(file.name);

    const fileId = crypto.randomUUID();
    const fileLabel = `Report ${fileIndex}`;
    const pages: PageRecord[] = [];
    const allPassages: PassageRecord[] = [];
    let passageCounter = nextPassageNumber;
    let orderCounter = 1;
    let fellBackToPrivate = false;
    let worstLegibility: "good" | "fair" | "poor" = "good";
    let detectedSpecies: "human" | "non-human" | "unknown" = "unknown";

    try {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const canvases: { pageNum: number; canvas: HTMLCanvasElement; pdfTextLines?: ReadLine[] }[] = [];

      if (isPdf) {
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfjs.getDocument({ data }).promise;
        const pageCount = Math.min(doc.numPages, READ_LIMITS.maxPagesPerFile);
        for (let p = 1; p <= pageCount; p++) {
          setStatusLabel(`Rendering page ${p} of ${pageCount}…`);
          setProgress(Math.round((p / pageCount) * 20));
          const page = await doc.getPage(p);
          const extracted = await extractPdfTextPage(page, 2);
          const viewport = page.getViewport({ scale: 2 });
          const c = document.createElement("canvas");
          c.width = Math.round(viewport.width);
          c.height = Math.round(viewport.height);
          const ctx = c.getContext("2d");
          if (!ctx) throw new Error("Canvas context unavailable");
          await page.render({ canvasContext: ctx, viewport, canvas: c }).promise;

          const pdfLines =
            extracted.text.trim().length >= 40
              ? wordsToNormalizedLines(extracted.words, c.width, c.height)
              : undefined;
          canvases.push({ pageNum: p, canvas: c, pdfTextLines: pdfLines });
        }
      } else {
        const url = URL.createObjectURL(file);
        try {
          const img = new Image();
          img.src = url;
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error("Could not open image file"));
          });
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          const ctx = c.getContext("2d");
          if (!ctx) throw new Error("Canvas context unavailable");
          ctx.drawImage(img, 0, 0);
          canvases.push({ pageNum: 1, canvas: c });
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      const tessLang = LANGUAGES.find((l) => l.code === docLang)?.tesseract ?? "eng";

      for (let idx = 0; idx < canvases.length; idx++) {
        const item = canvases[idx];
        const basePct = 20 + Math.round((idx / canvases.length) * 65);
        setProgress(basePct);
        setStatusLabel(`Reading page ${item.pageNum} of ${canvases.length}…`);

        const prep = await preprocessCanvasForVision(item.canvas);
        URL.revokeObjectURL(prep.imageUrl);

        let lines: ReadLine[] = [];
        let pageLegibility: "good" | "fair" | "poor" = "good";

        if (item.pdfTextLines && item.pdfTextLines.length > 0) {
          lines = item.pdfTextLines;
          pageLegibility = "good";
        } else if (mode === "enhanced") {
          try {
            let res = await callReadPage(prep.blob, docLang);
            lines = res.lines;
            pageLegibility = res.legibility;
            if (res.patientSpecies === "non-human") detectedSpecies = "non-human";
            else if (res.patientSpecies === "human" && detectedSpecies === "unknown") {
              detectedSpecies = "human";
            }

            // Adaptive retry with top/bottom tiles if legibility is poor or very few lines found.
            if (res.legibility === "poor" || res.lines.length < 3) {
              setSubLabel(`Re-reading page ${item.pageNum} in detail…`);
              const [topC, botC] = await Promise.all([
                cropHalfCanvas(item.canvas, "top"),
                cropHalfCanvas(item.canvas, "bottom"),
              ]);
              const [topPrep, botPrep] = await Promise.all([
                preprocessCanvasForVision(topC),
                preprocessCanvasForVision(botC),
              ]);
              URL.revokeObjectURL(topPrep.imageUrl);
              URL.revokeObjectURL(botPrep.imageUrl);
              const [topRes, botRes] = await Promise.all([
                callReadPage(topPrep.blob, docLang),
                callReadPage(botPrep.blob, docLang),
              ]);
              const merged = mergeTileLines(topRes.lines, botRes.lines);
              if (merged.length > lines.length) {
                lines = merged;
              }
            }
          } catch {
            // Silent fallback to Private on-device OCR.
            fellBackToPrivate = true;
            setSubLabel("Switched to on-device reading…");
            const words = await recognizeCanvas(prep.canvas, tessLang);
            lines = wordsToNormalizedLines(words, prep.width, prep.height);
            const avgConf =
              words.length > 0
                ? words.reduce((a, w) => a + w.confidence, 0) / words.length
                : 0;
            pageLegibility = avgConf >= 75 ? "good" : avgConf >= 50 ? "fair" : "poor";
          }
        } else {
          const words = await recognizeCanvas(prep.canvas, tessLang, (pct) => {
            setProgress(basePct + Math.round((pct / 100) * (65 / canvases.length)));
          });
          lines = wordsToNormalizedLines(words, prep.width, prep.height);
          const avgConf =
            words.length > 0
              ? words.reduce((a, w) => a + w.confidence, 0) / words.length
              : 0;
          pageLegibility = avgConf >= 75 ? "good" : avgConf >= 50 ? "fair" : "poor";
        }

        if (pageLegibility === "poor") worstLegibility = "poor";
        else if (pageLegibility === "fair" && worstLegibility === "good") worstLegibility = "fair";

        const pageText = lines.map((l) => l.text).join("\n");
        pages.push({
          id: `${fileId}:p${item.pageNum}`,
          chatId,
          fileId,
          page: item.pageNum,
          blob: prep.blob,
          width: prep.width,
          height: prep.height,
          lines,
          text: pageText,
        });

        const pagePassages = groupLinesIntoPassages({
          lines,
          chatId,
          fileId,
          fileLabel,
          page: item.pageNum,
          startOrder: orderCounter,
          startPassageNumber: passageCounter,
        });
        orderCounter += pagePassages.length;
        passageCounter += pagePassages.length;
        allPassages.push(...pagePassages);
      }

      setProgress(90);
      setStatusLabel("Indexing passages on your device…");

      if (allPassages.length > 0) {
        try {
          const vectors = await embedApi(allPassages.map((p) => p.text));
          for (let i = 0; i < allPassages.length; i++) {
            allPassages[i].vec = vectors[i];
          }
        } catch {
          // Embeddings are optional for small files; retrieval falls back cleanly.
        }
      }

      setProgress(100);
      onReady({
        file: {
          id: fileId,
          chatId,
          fileIndex,
          label: fileLabel,
          name: file.name,
          mime: file.type || "application/octet-stream",
          sizeBytes: file.size,
          pageCount: pages.length,
          legibility: worstLegibility,
          readingMode: fellBackToPrivate ? "private" : mode,
          patientSpecies: detectedSpecies,
          createdAt: Date.now(),
        },
        pages,
        passages: allPassages,
        fellBackToPrivate,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this file.");
    }
  }

  if (!pendingFile) return null;

  if (needsConsent) {
    return (
      <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="consent-title">
        <div className="modal-panel" style={{ maxWidth: 480 }}>
          <h2 id="consent-title" style={{ fontSize: "var(--fs-2)", marginBottom: "var(--s2)" }}>
            Choose how to read your report
          </h2>
          <p className="muted" style={{ fontSize: "var(--fs-0)", marginBottom: "var(--s3)" }}>
            <strong>Enhanced reading</strong> sends one page image at a time to our open-weight vision reader for accurate table reading. Your image is never stored or logged.
          </p>
          <p className="muted" style={{ fontSize: "var(--fs-0)", marginBottom: "var(--s4)" }}>
            <strong>Private reading</strong> keeps everything 100% on your device using Tesseract OCR (slower, less accurate on photos). You can change this anytime in Settings.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void onUpdateSettings({ readingMode: "enhanced", enhancedConsent: true });
                void processFile(pendingFile, "enhanced");
              }}
            >
              Use Enhanced reading
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                void onUpdateSettings({ readingMode: "private" });
                void processFile(pendingFile, "private");
              }}
            >
              Use Private (on-device)
            </button>
            <button type="button" className="btn btn-secondary" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="notice-banner" role="alert">
        <span>{error}</span>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Dismiss
        </button>
      </div>
    );
  }

  return <ProgressRing percent={progress} label={statusLabel} sublabel={subLabel} />;
}
