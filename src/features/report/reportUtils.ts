import { INPUT_LIMITS } from "../../../shared/constants";
import type { ReadLine } from "../../../shared/types";
import type { PassageRecord } from "../../storage/db";

const IDENTITY_PREFIX_RE =
  /^\s*(patient\s*name|name\s*:|mrn|uhid|patient\s*id|dob|date\s*of\s*birth|referred\s*by|physician|doctor\s*:|dr\.|hospital|clinic|address|phone|mobile)\b/i;

export function isIdentityLine(line: ReadLine): boolean {
  if (line.kind === "identity") return true;
  return IDENTITY_PREFIX_RE.test(line.text);
}

// Groups extracted lines on a single page into small passages (~5 table rows or ~110 words)
// so Viewer highlights stay tight and precise. Skips identity lines for privacy.
export function groupLinesIntoPassages(params: {
  lines: ReadLine[];
  chatId: string;
  fileId: string;
  fileLabel: string;
  page: number;
  startOrder: number;
  startPassageNumber: number;
}): PassageRecord[] {
  const usable = params.lines.filter((l) => l.text.trim().length > 0 && !isIdentityLine(l));
  if (usable.length === 0) return [];

  const result: PassageRecord[] = [];
  let currentLines: ReadLine[] = [];
  let wordCount = 0;
  let rowCount = 0;
  let charCount = 0;
  let order = params.startOrder;
  let num = params.startPassageNumber;

  const flush = () => {
    if (currentLines.length === 0) return;
    const text = currentLines
      .map((l) => l.text.trim())
      .join("\n")
      .slice(0, INPUT_LIMITS.passageMaxChars);
    const boxes = currentLines
      .map((l) => l.box)
      .filter((b): b is [number, number, number, number] => Array.isArray(b) && b.length === 4);
    const passageId = `f${num++}`;
    result.push({
      id: `${params.chatId}:${passageId}`,
      passageId,
      chatId: params.chatId,
      fileId: params.fileId,
      fileLabel: `${params.fileLabel} · page ${params.page}`,
      page: params.page,
      order: order++,
      text,
      boxes,
    });
    currentLines = [];
    wordCount = 0;
    rowCount = 0;
    charCount = 0;
  };

  for (const line of usable) {
    const words = line.text.trim().split(/\s+/).length;
    const lineChars = line.text.trim().length + 1;
    const isRow = line.kind === "row";

    if (
      currentLines.length > 0 &&
      (rowCount >= 5 ||
        wordCount + words > 110 ||
        charCount + lineChars > INPUT_LIMITS.passageMaxChars)
    ) {
      flush();
    }

    currentLines.push(line);
    wordCount += words;
    charCount += lineChars;
    if (isRow) rowCount++;
  }
  flush();

  return result;
}

// Merges top-half and bottom-half tile results (with 0..1000 tile coordinates)
// into full-page 0..1000 coordinates, deduplicating overlapping middle lines.
export function mergeTileLines(topLines: ReadLine[], bottomLines: ReadLine[]): ReadLine[] {
  const mappedTop: ReadLine[] = topLines.map((l) => ({
    ...l,
    box: l.box ? [l.box[0], Math.round(l.box[1] * 0.55), l.box[2], Math.round(l.box[3] * 0.55)] : undefined,
  }));
  const mappedBottom: ReadLine[] = bottomLines.map((l) => ({
    ...l,
    box: l.box
      ? [
          l.box[0],
          Math.min(1000, Math.round(450 + l.box[1] * 0.55)),
          l.box[2],
          Math.min(1000, Math.round(450 + l.box[3] * 0.55)),
        ]
      : undefined,
  }));

  const seen = new Set<string>();
  const merged: ReadLine[] = [];
  for (const line of [...mappedTop, ...mappedBottom]) {
    const norm = line.text.trim().toLowerCase().replace(/\s+/g, " ");
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    merged.push(line);
  }
  return merged;
}
