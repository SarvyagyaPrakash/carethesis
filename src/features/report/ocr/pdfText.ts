import type { PDFPageProxy } from "pdfjs-dist";
import type { WordItem } from "../chunking";

let workerConfigured = false;

export async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (!workerConfigured) {
    const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
    workerConfigured = true;
  }
  return pdfjs;
}

// Extracts words and exact canvas-pixel bounding boxes using pdfjs Util.transform.
export async function extractPdfTextPage(
  page: PDFPageProxy,
  scale = 2,
): Promise<{ text: string; words: WordItem[] }> {
  const { Util } = await loadPdfJs();
  const viewport = page.getViewport({ scale });
  const content = await page.getTextContent();
  const words: WordItem[] = [];
  const textParts: string[] = [];

  for (const rawItem of content.items) {
    const item = rawItem as {
      str?: string;
      transform?: number[];
      width?: number;
      height?: number;
    };
    const str = (item.str ?? "").trim();
    if (!str || !Array.isArray(item.transform) || item.transform.length < 6) continue;

    // Combine the page viewport transform with the text item transform so coordinates
    // match the rendered canvas pixels even when MediaBox/CropBox has non-zero offsets.
    const m = Util.transform(viewport.transform, item.transform);
    const fontHeight = Math.hypot(m[2], m[3]) || Math.hypot(m[0], m[1]) || (item.height ?? 12) * scale;
    const x = m[4];
    const y = m[5] - fontHeight * 0.85;
    const w = Math.max(4, (item.width ?? str.length * 6) * scale);
    const h = Math.max(10, fontHeight * 1.15);

    textParts.push(str);
    words.push({
      text: str,
      confidence: 100,
      box: {
        x: Math.max(0, Math.round(x)),
        y: Math.max(0, Math.round(y)),
        w: Math.round(w),
        h: Math.round(h),
      },
    });
  }

  return { text: textParts.join(" ").trim(), words };
}
