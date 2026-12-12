import type { Support } from "../../shared/types";
import { COMPARER_SYSTEM, JUDGE_GROUNDING_SYSTEM } from "../pipeline/prompts";
import { groqChat } from "./groq";

export interface GroundingResult {
  status: "ok" | "failed";
  overall?: Support;
  passages?: Array<{ id: string; support: Support }>;
  issues?: string[];
}

export interface CompareResult {
  status: "ok" | "failed";
  verdict?: "same" | "different" | "unclear";
}

function extractFirstJsonObject(raw: string): Record<string, unknown> | null {
  const stripped = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start === -1 || end <= start) return null;

  try {
    const parsed = JSON.parse(stripped.slice(start, end + 1)) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Invalid JSON
  }
  return null;
}

function isSupport(val: unknown): val is Support {
  return val === "full" || val === "partial" || val === "none";
}

export interface JudgeEnv {
  GROQ_API_KEY: string;
  GROQ_JUDGE_MODEL: string;
}

// Verifies answer claims against retrieved/file passages using the judge model (never user key).
export async function judgeGrounding(
  env: JudgeEnv,
  passages: Array<{ id: string; text: string }>,
  answer: string,
  citedIds: string[],
): Promise<GroundingResult> {
  if (!env.GROQ_API_KEY) return { status: "failed" };

  const passageLines = passages
    .map((p) => `[${p.id}] ${p.text.replace(/\s+/g, " ").trim()}`)
    .join("\n");
  const userMsg = `PASSAGES:\n${passageLines}\n\nCITED IDS: ${citedIds.join(", ") || "none"}\n\nANSWER:\n${answer}`;

  try {
    const res = await groqChat({
      apiKey: env.GROQ_API_KEY,
      model: env.GROQ_JUDGE_MODEL,
      messages: [
        { role: "system", content: JUDGE_GROUNDING_SYSTEM },
        { role: "user", content: userMsg },
      ],
      temperature: 0,
      maxTokens: 700,
    });

    const obj = extractFirstJsonObject(res.text);
    if (!obj || !isSupport(obj.overall)) {
      return { status: "failed" };
    }

    const rawPassages = Array.isArray(obj.passages) ? obj.passages : [];
    const parsedPassages: Array<{ id: string; support: Support }> = [];
    for (const item of rawPassages) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as { id?: unknown }).id === "string" &&
        isSupport((item as { support?: unknown }).support)
      ) {
        parsedPassages.push({
          id: (item as { id: string }).id,
          support: (item as { support: Support }).support,
        });
      }
    }

    const rawIssues = Array.isArray(obj.issues) ? obj.issues : [];
    const issues = rawIssues.filter((x): x is string => typeof x === "string");

    return {
      status: "ok",
      overall: obj.overall,
      passages: parsedPassages,
      issues,
    };
  } catch {
    return { status: "failed" };
  }
}

// Compares two answers to the same question for cache audits and eval runs.
export async function compareAnswers(
  env: JudgeEnv,
  question: string,
  answerA: string,
  answerB: string,
): Promise<CompareResult> {
  if (!env.GROQ_API_KEY) return { status: "failed" };

  const userMsg = `QUESTION: ${question}\nANSWER A: ${answerA}\nANSWER B: ${answerB}`;
  try {
    const res = await groqChat({
      apiKey: env.GROQ_API_KEY,
      model: env.GROQ_JUDGE_MODEL,
      messages: [
        { role: "system", content: COMPARER_SYSTEM },
        { role: "user", content: userMsg },
      ],
      temperature: 0,
      maxTokens: 700,
    });

    const obj = extractFirstJsonObject(res.text);
    const v = obj?.verdict;
    if (v === "same" || v === "different" || v === "unclear") {
      return { status: "ok", verdict: v };
    }
    return { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}
