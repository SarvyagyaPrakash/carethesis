// Pure projection-profile deskew detector on grayscale pixel arrays (0=black, 255=white).
export function findSkewAngle(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  if (width < 10 || height < 10 || gray.length !== width * height) return 0;

  const cx = width / 2;
  const cy = height / 2;

  const scoreAngle = (deg: number): number => {
    const rad = (deg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const rowSums = new Float64Array(height);

    for (let y = 0; y < height; y++) {
      const dy = y - cy;
      for (let x = 0; x < width; x++) {
        const darkness = 255 - gray[y * width + x];
        if (darkness < 20) continue;
        const ry = Math.round(-(x - cx) * sinA + dy * cosA + cy);
        if (ry >= 0 && ry < height) {
          rowSums[ry] += darkness;
        }
      }
    }

    let mean = 0;
    for (let i = 0; i < height; i++) mean += rowSums[i];
    mean /= height;

    let variance = 0;
    for (let i = 0; i < height; i++) {
      const d = rowSums[i] - mean;
      variance += d * d;
    }
    return variance / height;
  };

  const baseVar = scoreAngle(0);
  let bestAngle = 0;
  let bestVar = baseVar;

  for (let deg = -10; deg <= 10; deg += 0.5) {
    if (deg === 0) continue;
    const v = scoreAngle(deg);
    if (v > bestVar) {
      bestVar = v;
      bestAngle = deg;
    }
  }

  // Only rotate if variance improves clearly over 0 degrees.
  return bestVar > baseVar * 1.05 ? bestAngle : 0;
}

export function deskewCanvas(source: HTMLCanvasElement): {
  canvas: HTMLCanvasElement;
  angleDeg: number;
} {
  const maxDim = 360;
  const scale = Math.min(1, maxDim / Math.max(source.width, source.height));
  const sw = Math.max(1, Math.round(source.width * scale));
  const sh = Math.max(1, Math.round(source.height * scale));

  const small = document.createElement("canvas");
  small.width = sw;
  small.height = sh;
  const sCtx = small.getContext("2d");
  if (!sCtx) return { canvas: source, angleDeg: 0 };

  sCtx.drawImage(source, 0, 0, sw, sh);
  const imgData = sCtx.getImageData(0, 0, sw, sh).data;
  const gray = new Uint8ClampedArray(sw * sh);
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    gray[i] = Math.round(0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2]);
  }

  const angleDeg = findSkewAngle(gray, sw, sh);
  if (angleDeg === 0) {
    return { canvas: source, angleDeg: 0 };
  }

  const out = document.createElement("canvas");
  out.width = source.width;
  out.height = source.height;
  const oCtx = out.getContext("2d");
  if (!oCtx) return { canvas: source, angleDeg: 0 };

  oCtx.fillStyle = "#ffffff";
  oCtx.fillRect(0, 0, out.width, out.height);
  oCtx.translate(out.width / 2, out.height / 2);
  oCtx.rotate((angleDeg * Math.PI) / 180);
  oCtx.drawImage(source, -source.width / 2, -source.height / 2);

  return { canvas: out, angleDeg };
}
