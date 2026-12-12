import type { WordItem } from "../chunking";
import { preparePrivateOcrCanvas } from "./binarize";
import { deskewCanvas } from "./deskew";

function extractWords(
  blocks: Array<{
    paragraphs?: Array<{
      lines?: Array<{
        words?: Array<{ text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }>;
      }>;
    }>;
  }> | null | undefined,
  scaleX: number,
  scaleY: number,
): WordItem[] {
  const words: WordItem[] = [];
  for (const block of blocks ?? []) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const w of line.words ?? []) {
          if (!w.text.trim()) continue;
          words.push({
            text: w.text.trim(),
            confidence: w.confidence,
            box: {
              x: Math.max(0, Math.round(w.bbox.x0 * scaleX)),
              y: Math.max(0, Math.round(w.bbox.y0 * scaleY)),
              w: Math.max(1, Math.round((w.bbox.x1 - w.bbox.x0) * scaleX)),
              h: Math.max(1, Math.round((w.bbox.y1 - w.bbox.y0) * scaleY)),
            },
          });
        }
      }
    }
  }
  return words;
}

function scoreWords(words: WordItem[]): number {
  if (words.length === 0) return 0;
  const avgConf = words.reduce((a, w) => a + w.confidence, 0) / words.length;
  const alnumChars = words.reduce((a, w) => a + (w.text.match(/[a-z0-9]/gi)?.length ?? 0), 0);
  return avgConf * Math.sqrt(Math.max(1, alnumChars));
}

// Runs upgraded Private Tesseract.js v7 OCR: upscale + contrast norm + Bradley threshold + deskew + LSTM-only.
export async function recognizeCanvas(
  canvas: HTMLCanvasElement,
  tesseractLang: string,
  onProgress?: (pct: number) => void,
): Promise<WordItem[]> {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const { canvas: deskewed } = deskewCanvas(canvas);
  const prepared = preparePrivateOcrCanvas(deskewed);
  const scaleX = canvas.width / Math.max(1, prepared.width);
  const scaleY = canvas.height / Math.max(1, prepared.height);

  const worker = await createWorker(tesseractLang, OEM.LSTM_ONLY, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/",
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number" && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });

  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    const res6 = await worker.recognize(prepared, {}, { blocks: true });
    const words6 = extractWords(res6.data.blocks, scaleX, scaleY);
    const avg6 = words6.length > 0 ? words6.reduce((a, w) => a + w.confidence, 0) / words6.length : 0;

    if (avg6 >= 70 && words6.length >= 8) {
      return words6;
    }

    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN });
    const res4 = await worker.recognize(prepared, {}, { blocks: true });
    const words4 = extractWords(res4.data.blocks, scaleX, scaleY);

    return scoreWords(words4) > scoreWords(words6) ? words4 : words6;
  } finally {
    await worker.terminate();
  }
}
