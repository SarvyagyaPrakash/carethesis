import { INPUT_LIMITS } from "../../../shared/constants";
import type { PassageRef } from "../../../shared/types";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WordItem {
  text: string;
  confidence: number;
  box: Box;
}

export interface LocalPassage extends PassageRef {
  boxes: Box[];
}

export interface PageWordsInput {
  page: number;
  words: WordItem[];
}

// Merges adjacent word boxes on the same text line into clean highlight rectangles with padding.
export function mergeBoxesToLines(boxes: Box[], pad = 3): Box[] {
  if (boxes.length === 0) return [];

  const sorted = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: Box[][] = [];

  for (const box of sorted) {
    const midY = box.y + box.h / 2;
    const match = lines.find((line) => {
      const ref = line[0];
      const refMidY = ref.y + ref.h / 2;
      const tol = Math.max(ref.h, box.h) * 0.6;
      return Math.abs(midY - refMidY) <= tol;
    });
    if (match) {
      match.push(box);
    } else {
      lines.push([box]);
    }
  }

  return lines.map((line) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const b of line) {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    return {
      x: Math.max(0, Math.round(minX - pad)),
      y: Math.max(0, Math.round(minY - pad)),
      w: Math.round(maxX - minX + pad * 2),
      h: Math.round(maxY - minY + pad * 2),
    };
  });
}

// Groups OCR/PDF words into overlapping passages within INPUT_LIMITS.passageMaxChars.
export function buildPassagesFromPages(
  pages: PageWordsInput[],
  lengthMode: "words" | "chars",
): LocalPassage[] {
  const passages: LocalPassage[] = [];
  const targetUnits = lengthMode === "chars" ? 220 : 120;
  let counter = 1;

  for (const pageData of pages) {
    const words = pageData.words.filter((w) => w.text.trim().length > 0);
    if (words.length === 0) continue;

    let start = 0;
    while (start < words.length) {
      const selected: WordItem[] = [];
      let units = 0;
      let charLen = 0;
      let cur = start;

      while (cur < words.length) {
        const w = words[cur];
        const wText = w.text.trim();
        const addLen = selected.length === 0 ? wText.length : wText.length + 1;
        if (charLen + addLen > INPUT_LIMITS.passageMaxChars) {
          if (selected.length === 0) {
            selected.push({ ...w, text: wText.slice(0, INPUT_LIMITS.passageMaxChars) });
            cur++;
          }
          break;
        }

        selected.push(w);
        charLen += addLen;
        units += lengthMode === "chars" ? Array.from(wText).length : 1;
        cur++;
        if (units >= targetUnits) break;
      }

      const text = selected.map((w) => w.text.trim()).join(" ");
      const meanConf =
        selected.reduce((sum, w) => sum + w.confidence, 0) / Math.max(1, selected.length);

      passages.push({
        id: `f${counter++}`,
        text,
        page: pageData.page,
        ocrConfidence: Math.round(meanConf),
        boxes: mergeBoxesToLines(selected.map((w) => w.box)),
      });

      if (cur >= words.length) break;
      // Overlap by roughly one line (~10 words) while guaranteeing forward progress.
      const step = Math.max(1, cur - start - 10);
      start += step;
    }
  }

  return passages;
}
