import { findSkewAngle } from "./deskew";

const MAX_LONG_SIDE_PX = 2000;
const TARGET_MAX_JPEG_BYTES = 1_200_000;

export interface PreprocessedPageImage {
  blob: Blob;
  imageUrl: string;
  width: number;
  height: number;
  angleDeg: number;
  quality: number;
  canvas: HTMLCanvasElement;
}

// Prepares a page canvas for /api/read-page:
// 1) Deskew only when |angle| > 1.5 degrees.
// 2) Resize so the longest side is at most READ_LIMITS.maxLongSidePx (2000 px).
// 3) Encode as JPEG starting at quality 0.85, stepping down if needed to stay <= 1.2 MB.
export async function preprocessCanvasForVision(
  source: HTMLCanvasElement,
): Promise<PreprocessedPageImage> {
  // Detect skew on a small grayscale thumbnail first.
  const thumbMax = 360;
  const thumbScale = Math.min(1, thumbMax / Math.max(source.width, source.height));
  const tw = Math.max(1, Math.round(source.width * thumbScale));
  const th = Math.max(1, Math.round(source.height * thumbScale));

  const small = document.createElement("canvas");
  small.width = tw;
  small.height = th;
  const sCtx = small.getContext("2d");
  let angleDeg = 0;
  if (sCtx) {
    sCtx.drawImage(source, 0, 0, tw, th);
    const imgData = sCtx.getImageData(0, 0, tw, th).data;
    const gray = new Uint8ClampedArray(tw * th);
    for (let i = 0; i < gray.length; i++) {
      const p = i * 4;
      gray[i] = Math.round(0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2]);
    }
    const detected = findSkewAngle(gray, tw, th);
    if (Math.abs(detected) > 1.5) {
      angleDeg = detected;
    }
  }

  // Resize + optional rotation in one pass onto the target canvas.
  const longSide = Math.max(source.width, source.height);
  const scale = longSide > MAX_LONG_SIDE_PX ? MAX_LONG_SIDE_PX / longSide : 1;
  const targetW = Math.max(1, Math.round(source.width * scale));
  const targetH = Math.max(1, Math.round(source.height * scale));

  const out = document.createElement("canvas");
  out.width = targetW;
  out.height = targetH;
  const oCtx = out.getContext("2d");
  if (!oCtx) throw new Error("Canvas context unavailable");

  oCtx.fillStyle = "#ffffff";
  oCtx.fillRect(0, 0, targetW, targetH);
  if (angleDeg !== 0) {
    oCtx.translate(targetW / 2, targetH / 2);
    oCtx.rotate((angleDeg * Math.PI) / 180);
    oCtx.drawImage(source, -targetW / 2, -targetH / 2, targetW, targetH);
  } else {
    oCtx.drawImage(source, 0, 0, targetW, targetH);
  }

  const qualities = [0.85, 0.78, 0.7, 0.6];
  let chosenBlob: Blob | null = null;
  let chosenQuality = 0.85;

  for (const q of qualities) {
    const blob = await new Promise<Blob>((resolve, reject) => {
      out.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("JPEG encode failed"))),
        "image/jpeg",
        q,
      );
    });
    chosenBlob = blob;
    chosenQuality = q;
    if (blob.size <= TARGET_MAX_JPEG_BYTES) break;
  }

  if (!chosenBlob) throw new Error("JPEG encode failed");

  return {
    blob: chosenBlob,
    imageUrl: URL.createObjectURL(chosenBlob),
    width: targetW,
    height: targetH,
    angleDeg,
    quality: chosenQuality,
    canvas: out,
  };
}
