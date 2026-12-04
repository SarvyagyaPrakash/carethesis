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

// Extracts words and pixel-space bounding boxes from a PDF page at the given render scale.
export async function extractPdfTextPage(
  page: {
    getViewport: (opts: { scale: number }) => { width: number; height: number };
    getTextContent: () => Promise<{ items: unknown[] }>;
  },
  scale = 2,
): Promise<{ text: string; words: WordItem[] }> {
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

    const tx = item.transform;
    const fontHeight = Math.hypot(tx[2], tx[3]) || item.height || 12;
    const x = tx[4] * scale;
    const y = viewport.height - tx[5] * scale - fontHeight * scale;
    const w = Math.max(4, (item.width ?? str.length * 6) * scale);
    const h = Math.max(8, fontHeight * scale);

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
