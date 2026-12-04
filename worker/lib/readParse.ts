import { READ_LIMITS } from "../../shared/constants";
import type { LineKind, ReadLine, ReadPageResponse } from "../../shared/types";

export type ParsedReadPage = Omit<ReadPageResponse, "ok" | "provider" | "model">;

const VALID_LEGIBILITY = new Set(["good", "fair", "poor"]);
const VALID_SPECIES = new Set(["human", "non-human", "unknown"]);
const VALID_KINDS = new Set<LineKind>(["identity", "heading", "row", "text"]);

export function validBox(box: unknown): box is [number, number, number, number] {
  if (!Array.isArray(box) || box.length !== 4) return false;
  const [x1, y1, x2, y2] = box;
  if (
    typeof x1 !== "number" ||
    typeof y1 !== "number" ||
    typeof x2 !== "number" ||
    typeof y2 !== "number"
  ) {
    return false;
  }
  if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
    return false;
  }
  if (x1 < 0 || y1 < 0 || x2 > 1000 || y2 > 1000) return false;
  return x1 < x2 && y1 < y2;
}

export function parseReadOutput(raw: string): ParsedReadPage {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("No JSON object found in vision output");
  }

  let obj: Record<string, unknown>;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Vision output is not a JSON object");
    }
    obj = parsed as Record<string, unknown>;
  } catch {
    throw new Error("Invalid JSON in vision output");
  }

  const legibility =
    typeof obj.legibility === "string" && VALID_LEGIBILITY.has(obj.legibility)
      ? (obj.legibility as ParsedReadPage["legibility"])
      : "fair";

  const patientSpecies =
    typeof obj.patientSpecies === "string" && VALID_SPECIES.has(obj.patientSpecies)
      ? (obj.patientSpecies as ParsedReadPage["patientSpecies"])
      : "unknown";

  const language =
    typeof obj.language === "string" && obj.language.trim().length > 0
      ? obj.language.trim().slice(0, 16)
      : "unknown";

  if (!Array.isArray(obj.lines) || obj.lines.length === 0) {
    throw new Error("Vision output has no lines");
  }

  const lines: ReadLine[] = [];
  for (const rawLine of obj.lines.slice(0, READ_LIMITS.maxLinesPerPage)) {
    if (!rawLine || typeof rawLine !== "object") continue;
    const item = rawLine as Record<string, unknown>;
    const text = typeof item.text === "string" ? item.text.trim().slice(0, 400) : "";
    if (!text) continue;

    const kind: LineKind =
      typeof item.kind === "string" && VALID_KINDS.has(item.kind as LineKind)
        ? (item.kind as LineKind)
        : "text";

    const cells = Array.isArray(item.cells)
      ? item.cells
          .filter((c): c is string => typeof c === "string")
          .slice(0, 12)
          .map((c) => c.trim().slice(0, 120))
      : undefined;

    const lineOut: ReadLine = { kind, text };
    if (cells && cells.length > 0) lineOut.cells = cells;
    if (validBox(item.box)) {
      lineOut.box = [
        Math.round(item.box[0]),
        Math.round(item.box[1]),
        Math.round(item.box[2]),
        Math.round(item.box[3]),
      ];
    }
    lines.push(lineOut);
  }

  if (lines.length === 0) {
    throw new Error("Vision output has no non-empty lines");
  }

  return { legibility, language, patientSpecies, lines };
}
