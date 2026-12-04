// Pure grayscale contrast normalization and Bradley adaptive thresholding
// for Private on-device Tesseract OCR.

export function normalizeContrast(gray: Uint8ClampedArray): Uint8ClampedArray {
  if (gray.length === 0) return gray;
  let min = 255;
  let max = 0;
  for (let i = 0; i < gray.length; i++) {
    const v = gray[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const range = max - min;
  if (range < 16) return new Uint8ClampedArray(gray);

  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) {
    out[i] = Math.round(((gray[i] - min) * 255) / range);
  }
  return out;
}

// Bradley-Roth integral-image adaptive threshold: outputs 0 (black ink) or 255 (white paper).
export function bradleyThreshold(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  t = 0.15,
): Uint8ClampedArray {
  if (width <= 0 || height <= 0 || gray.length !== width * height) {
    return new Uint8ClampedArray(gray);
  }

  const out = new Uint8ClampedArray(width * height);
  const intImg = new Float64Array(width * height);

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      rowSum += gray[idx];
      intImg[idx] = y === 0 ? rowSum : intImg[(y - 1) * width + x] + rowSum;
    }
  }

  const s2 = Math.max(4, Math.floor(Math.min(width, height) / 16));

  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - s2);
    const y2 = Math.min(height - 1, y + s2);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - s2);
      const x2 = Math.min(width - 1, x + s2);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);

      const br = intImg[y2 * width + x2];
      const bl = x1 > 0 ? intImg[y2 * width + (x1 - 1)] : 0;
      const tr = y1 > 0 ? intImg[(y1 - 1) * width + x2] : 0;
      const tl = x1 > 0 && y1 > 0 ? intImg[(y1 - 1) * width + (x1 - 1)] : 0;
      const sum = br - bl - tr + tl;

      const idx = y * width + x;
      out[idx] = gray[idx] * count <= sum * (1 - t) ? 0 : 255;
    }
  }

  return out;
}

export function preparePrivateOcrCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const longSide = Math.max(source.width, source.height);
  const scale = longSide > 0 && longSide < 1800 ? Math.min(3, 2400 / longSide) : 1;
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));

  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return source;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
  }

  const norm = normalizeContrast(gray);
  const bin = bradleyThreshold(norm, w, h);
  for (let i = 0; i < bin.length; i++) {
    const p = i * 4;
    const v = bin[i];
    data[p] = v;
    data[p + 1] = v;
    data[p + 2] = v;
    data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}
