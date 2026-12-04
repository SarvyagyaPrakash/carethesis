import type { PDFPageProxy } from "pdfjs-dist";
import { deskewCanvas } from "./deskew";

export interface RenderedPage {
  page: number;
  canvas: HTMLCanvasElement;
  imageUrl: string;
  width: number;
  height: number;
  angleDeg: number;
}

export async function renderImageFile(file: File): Promise<RenderedPage> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not load image file"));
    });

    const rawCanvas = document.createElement("canvas");
    rawCanvas.width = img.naturalWidth;
    rawCanvas.height = img.naturalHeight;
    const ctx = rawCanvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");
    ctx.drawImage(img, 0, 0);

    const { canvas, angleDeg } = deskewCanvas(rawCanvas);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Image encode failed"))), "image/png");
    });

    return {
      page: 1,
      canvas,
      imageUrl: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
      angleDeg,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function renderPdfPageToCanvas(
  page: PDFPageProxy,
  pageNum: number,
  scale = 2,
): Promise<RenderedPage> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Page encode failed"))), "image/png");
  });

  return {
    page: pageNum,
    canvas,
    imageUrl: URL.createObjectURL(blob),
    width: canvas.width,
    height: canvas.height,
    angleDeg: 0,
  };
}
