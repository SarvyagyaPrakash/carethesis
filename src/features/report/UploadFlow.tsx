import { useState } from "react";
import { LANGUAGES, PRIVACY_FILE_LINE, type LangCode } from "../../../shared/constants";
import { Icon } from "../../components/icons";
import { buildPassagesFromPages, type PageWordsInput } from "./chunking";
import { ExtractedTextPanel } from "./ExtractedTextPanel";
import { extractPdfTextPage, loadPdfJs } from "./ocr/pdfText";
import { recognizeCanvas } from "./ocr/recognize";
import { renderImageFile, renderPdfPageToCanvas } from "./ocr/renderPage";
import type { ReportPageImage, ReportSession } from "./reportTypes";
import { embedPassagesInBatches } from "./retrieval";

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_PDF_PAGES = 10;

export function UploadFlow({
  pendingFile,
  defaultLang,
  onCancel,
  onReady,
}: {
  pendingFile: File | null;
  defaultLang: LangCode;
  onCancel: () => void;
  onReady: (session: ReportSession) => void;
}) {
  const [docLang, setDocLang] = useState<LangCode>(defaultLang);
  const [step, setStep] = useState<"lang" | "reading" | "review">("lang");
  const [progressText, setProgressText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [reviewSession, setReviewSession] = useState<ReportSession | null>(null);

  if (!pendingFile) return null;

  const startReading = async () => {
    setError(null);
    if (pendingFile.size > MAX_FILE_BYTES) {
      setError("File is larger than 15 MB. Please choose a smaller image or PDF.");
      return;
    }

    setStep("reading");
    const langInfo = LANGUAGES.find((l) => l.code === docLang) ?? LANGUAGES[0];
    const pagesOut: ReportPageImage[] = [];
    const pageWords: PageWordsInput[] = [];

    try {
      if (pendingFile.type === "application/pdf") {
        setProgressText("Loading PDF reader on this device…");
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await pendingFile.arrayBuffer());
        const pdf = await pdfjs.getDocument({ data }).promise;
        if (pdf.numPages > MAX_PDF_PAGES) {
          throw new Error(`PDF has ${pdf.numPages} pages (max ${MAX_PDF_PAGES}).`);
        }

        for (let pNum = 1; pNum <= pdf.numPages; pNum++) {
          setProgressText(`Reading your file on this device… page ${pNum} of ${pdf.numPages}`);
          const page = await pdf.getPage(pNum);
          const rendered = await renderPdfPageToCanvas(page, pNum, 2);
          const pdfExtracted = await extractPdfTextPage(page, 2);

          let words = pdfExtracted.words;
          let text = pdfExtracted.text;
          if (text.length < 20) {
            words = await recognizeCanvas(rendered.canvas, langInfo.tesseract, (pct) => {
              setProgressText(
                `Reading your file on this device… page ${pNum} of ${pdf.numPages} (${pct}%)`,
              );
            });
            text = words.map((w) => w.text).join(" ");
          }

          const conf =
            words.length > 0
              ? Math.round(words.reduce((s, w) => s + w.confidence, 0) / words.length)
              : 0;
          pagesOut.push({
            page: pNum,
            imageUrl: rendered.imageUrl,
            width: rendered.width,
            height: rendered.height,
            text,
            confidence: conf,
            wasDeskewed: false,
          });
          pageWords.push({ page: pNum, words });
        }
      } else {
        setProgressText("Reading your file on this device… page 1 of 1");
        const rendered = await renderImageFile(pendingFile);
        const words = await recognizeCanvas(rendered.canvas, langInfo.tesseract, (pct) => {
          setProgressText(`Reading your file on this device… page 1 of 1 (${pct}%)`);
        });
        const text = words.map((w) => w.text).join(" ");
        const conf =
          words.length > 0
            ? Math.round(words.reduce((s, w) => s + w.confidence, 0) / words.length)
            : 0;
        pagesOut.push({
          page: 1,
          imageUrl: rendered.imageUrl,
          width: rendered.width,
          height: rendered.height,
          text,
          confidence: conf,
          wasDeskewed: rendered.angleDeg !== 0,
        });
        pageWords.push({ page: 1, words });
      }

      const passages = buildPassagesFromPages(pageWords, langInfo.lengthMode);
      setProgressText("Preparing passages for fast search…");
      const vectors = passages.length > 0 ? await embedPassagesInBatches(passages) : [];
      const meanConfidence =
        pagesOut.length > 0
          ? Math.round(pagesOut.reduce((s, p) => s + p.confidence, 0) / pagesOut.length)
          : 0;

      setReviewSession({
        fileName: pendingFile.name,
        docLang,
        pages: pagesOut,
        passages,
        vectors,
        meanConfidence,
      });
      setStep("review");
    } catch (err: unknown) {
      for (const p of pagesOut) URL.revokeObjectURL(p.imageUrl);
      setError(err instanceof Error ? err.message : "Could not read this file.");
      setStep("lang");
    }
  };

  if (step === "review" && reviewSession) {
    return (
      <ExtractedTextPanel
        session={reviewSession}
        onConfirm={() => onReady(reviewSession)}
        onRetryLang={() => {
          for (const p of reviewSession.pages) URL.revokeObjectURL(p.imageUrl);
          setReviewSession(null);
          setStep("lang");
        }}
      />
    );
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="upload-title">
      <div className="modal-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 id="upload-title">
            {step === "reading" ? "Reading your file…" : "What language is the text in your file?"}
          </h2>
          {step !== "reading" && (
            <button type="button" className="icon-btn" onClick={onCancel} aria-label="Cancel upload">
              <Icon name="close" />
            </button>
          )}
        </div>

        <p className="chip chip-sage" style={{ width: "fit-content" }}>
          <Icon name="shield" size={16} />
          <span>{PRIVACY_FILE_LINE}</span>
        </p>

        {error && (
          <div className="emergency-strip" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        )}

        {step === "lang" && (
          <>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ fontWeight: 600 }}>Document language ({pendingFile.name})</span>
              <select
                className="select"
                value={docLang}
                onChange={(e) => setDocLang(e.target.value as LangCode)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.english})
                  </option>
                ))}
              </select>
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--s2)" }}>
              <button type="button" className="btn btn-ghost" onClick={onCancel}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={() => void startReading()}>
                Read file on this device
              </button>
            </div>
          </>
        )}

        {step === "reading" && (
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s4) 0" }}>
            <span className="breathe-dots" aria-hidden="true">
              <span className="breathe-dot" />
              <span className="breathe-dot" />
              <span className="breathe-dot" />
            </span>
            <span role="status">{progressText}</span>
          </div>
        )}
      </div>
    </div>
  );
}
