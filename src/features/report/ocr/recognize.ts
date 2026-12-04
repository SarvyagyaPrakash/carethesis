import type { WordItem } from "../chunking";

// Runs Tesseract.js v7 OCR on a canvas and returns word-level bounding boxes & confidence.
export async function recognizeCanvas(
  canvas: HTMLCanvasElement,
  tesseractLang: string,
  onProgress?: (pct: number) => void,
): Promise<WordItem[]> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(tesseractLang, 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number" && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });

  try {
    const result = await worker.recognize(canvas, {}, { blocks: true });
    const words: WordItem[] = [];
    for (const block of result.data.blocks ?? []) {
      for (const para of block.paragraphs ?? []) {
        for (const line of para.lines ?? []) {
          for (const w of line.words ?? []) {
            if (!w.text.trim()) continue;
            words.push({
              text: w.text.trim(),
              confidence: w.confidence,
              box: {
                x: Math.max(0, Math.round(w.bbox.x0)),
                y: Math.max(0, Math.round(w.bbox.y0)),
                w: Math.max(1, Math.round(w.bbox.x1 - w.bbox.x0)),
                h: Math.max(1, Math.round(w.bbox.y1 - w.bbox.y0)),
              },
            });
          }
        }
      }
    }
    return words;
  } finally {
    await worker.terminate();
  }
}
