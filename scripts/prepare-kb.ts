import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { XMLParser } from "fast-xml-parser";
import { KB_MAX_CHUNKS } from "../shared/constants";

const TOPICS = [
  "Fever", "Headache", "Migraine", "Cough", "Sore Throat", "Common Cold", "Flu", "COVID-19",
  "Bronchitis", "Pneumonia", "Asthma", "Allergy", "Dizziness and Vertigo", "Fatigue",
  "Nausea and Vomiting", "Diarrhea", "Constipation", "Heartburn", "GERD", "Abdominal Pain",
  "Back Pain", "Chest Pain", "Breathing Problems", "Rashes", "Itching", "Eczema", "Acne",
  "Hair Loss", "Muscle Cramps", "Joint Disorders", "Arthritis", "Gout", "Osteoporosis",
  "Dehydration", "Sleep Disorders", "Insomnia", "Stress", "Anxiety", "Depression",
  "Menstruation", "Menopause", "Pregnancy", "Polycystic Ovary Syndrome",
  "Urinary Tract Infections", "Kidney Stones", "Kidney Diseases", "Liver Diseases",
  "Fatty Liver Disease", "Hepatitis", "Jaundice", "Gallstones", "Anemia", "Iron",
  "Vitamin B", "Vitamin D", "Calcium", "Thyroid Diseases", "Hyperthyroidism",
  "Hypothyroidism", "Diabetes", "Type 1 Diabetes", "Type 2 Diabetes", "Prediabetes",
  "Blood Sugar", "Diabetes Tests", "Cholesterol", "Cholesterol Levels",
  "High Blood Pressure", "Low Blood Pressure", "Heart Diseases", "Heart Attack",
  "Heart Failure", "Stroke", "Blood Tests", "Blood Count Tests", "Obesity", "Nutrition",
  "Exercise and Physical Fitness", "Dengue", "Malaria", "Typhoid Fever", "Tuberculosis",
  "Chickenpox", "Food Poisoning", "Peptic Ulcer", "Ear Infections", "Epilepsy", "Burns",
  "Wounds and Injuries", "Fractures", "Sprains and Strains", "First Aid", "Vaccines",
  "Immunization", "Smoking", "Alcohol",
];

interface RawTopic {
  "@_id"?: string;
  "@_title"?: string;
  "@_url"?: string;
  "@_language"?: string;
  "full-summary"?: string;
}

export interface PreparedChunk {
  id: string;
  title: string;
  url: string;
  doc: string;
  chunk: number;
  text: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

function htmlToPlainText(rawSummary: string): string {
  let html = decodeEntities(rawSummary);
  // Turn list items and paragraph breaks into clean sentence boundaries.
  html = html.replace(/<\/li>/gi, ". ");
  html = html.replace(/<li[^>]*>/gi, " ");
  html = html.replace(/<\/(p|div|h[1-6]|br)>/gi, ". ");
  html = html.replace(/<[^>]+>/g, " ");
  html = decodeEntities(html);
  // Clean up duplicate periods and whitespace.
  return html
    .replace(/\s+/g, " ")
    .replace(/([.!?])\s*\./g, "$1")
    .trim();
}

function splitSentences(text: string): string[] {
  const parts = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  return parts;
}

function wordCount(s: string): number {
  return s.trim() ? s.trim().split(/\s+/).length : 0;
}

function buildChunks(topic: RawTopic): PreparedChunk[] {
  const id = String(topic["@_id"] ?? "").trim();
  const title = String(topic["@_title"] ?? "").trim();
  const url = String(topic["@_url"] ?? "").trim();
  const summary = typeof topic["full-summary"] === "string" ? topic["full-summary"] : "";
  const plain = htmlToPlainText(summary);
  if (!id || !title || !plain) return [];

  const sentences = splitSentences(plain);
  const chunks: PreparedChunk[] = [];
  let idx = 0;

  while (idx < sentences.length && chunks.length < 6) {
    const selected: string[] = [];
    let words = 0;
    let cur = idx;

    while (cur < sentences.length) {
      const next = sentences[cur];
      const nextWords = wordCount(next);
      const candidate = [...selected, next].join(" ");
      if (candidate.length > 1500) {
        if (selected.length === 0) {
          selected.push(next.slice(0, 1500));
          cur++;
        }
        break;
      }
      selected.push(next);
      words += nextWords;
      cur++;
      if (words >= 110) break;
    }

    const text = selected.join(" ").trim();
    if (text) {
      const chunkNum = chunks.length + 1;
      chunks.push({
        id: `kb-${id}-${chunkNum}`,
        title,
        url,
        doc: `mplus-${id}`,
        chunk: chunkNum,
        text,
      });
    }

    if (cur >= sentences.length) break;
    // 1-sentence overlap when advancing, ensuring progress even for single-sentence chunks.
    idx = cur - idx > 1 ? cur - 1 : cur;
  }

  return chunks;
}

async function main(): Promise<void> {
  const xmlPath = resolve("knowledge/raw/mplus_topics.xml");
  const xmlText = await readFile(xmlPath, "utf8");

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
  });
  const parsed = parser.parse(xmlText) as {
    "health-topics"?: { "health-topic"?: RawTopic[] };
  };

  const allTopics = parsed["health-topics"]?.["health-topic"] ?? [];
  if (allTopics.length > 0) {
    const first = allTopics[0];
    console.log("First XML record:", {
      id: first["@_id"],
      title: first["@_title"],
      language: first["@_language"],
      url: first["@_url"],
    });
  }

  const englishTopics = allTopics.filter((t) => t["@_language"] === "English");
  const usedIds = new Set<string>();

  const matched: Array<{ requested: string; matchedTitle: string; chunks: PreparedChunk[] }> = [];
  const unmatched: string[] = [];

  for (const wanted of TOPICS) {
    const lowerWanted = wanted.toLowerCase();
    let found = englishTopics.find(
      (t) =>
        !usedIds.has(String(t["@_id"])) &&
        String(t["@_title"] ?? "").toLowerCase() === lowerWanted,
    );
    if (!found) {
      found = englishTopics.find(
        (t) =>
          !usedIds.has(String(t["@_id"])) &&
          String(t["@_title"] ?? "").toLowerCase().includes(lowerWanted),
      );
    }

    if (!found) {
      unmatched.push(wanted);
      continue;
    }

    usedIds.add(String(found["@_id"]));
    const chunks = buildChunks(found);
    matched.push({
      requested: wanted,
      matchedTitle: String(found["@_title"]),
      chunks,
    });
  }

  // Enforce KB_MAX_CHUNKS by dropping topics from the END if needed.
  let totalChunks = matched.reduce((acc, m) => acc + m.chunks.length, 0);
  const droppedTopics: string[] = [];
  while (totalChunks > KB_MAX_CHUNKS && matched.length > 0) {
    const removed = matched.pop()!;
    totalChunks -= removed.chunks.length;
    droppedTopics.push(`${removed.matchedTitle} (${removed.chunks.length} chunks)`);
  }

  const finalChunks = matched.flatMap((m) => m.chunks);

  const outDir = resolve("knowledge/prepared");
  await mkdir(outDir, { recursive: true });
  await writeFile(
    resolve(outDir, "chunks.json"),
    JSON.stringify(finalChunks, null, 2),
    "utf8",
  );

  const reportLines = [
    "# MedlinePlus KB Prepare Report",
    "",
    `- **Total English topics in XML:** ${englishTopics.length}`,
    `- **Requested topics:** ${TOPICS.length}`,
    `- **Matched topics kept:** ${matched.length}`,
    `- **Unmatched topics:** ${unmatched.length}`,
    `- **Dropped topics (for KB_MAX_CHUNKS=${KB_MAX_CHUNKS}):** ${droppedTopics.length}`,
    `- **Total chunks:** ${finalChunks.length}`,
    "",
    "## Matched Topics",
    ...matched.map(
      (m) => `- **${m.requested}** → ${m.matchedTitle} (${m.chunks.length} chunks)`,
    ),
    "",
    "## Unmatched Topics",
    ...(unmatched.length > 0 ? unmatched.map((u) => `- ${u}`) : ["- None"]),
    "",
    "## Dropped Topics",
    ...(droppedTopics.length > 0 ? droppedTopics.map((d) => `- ${d}`) : ["- None"]),
    "",
  ];
  await writeFile(
    resolve("knowledge/prepare-report.md"),
    reportLines.join("\n"),
    "utf8",
  );

  console.log(
    `Prepared ${finalChunks.length} chunks from ${matched.length} topics (${unmatched.length} unmatched, ${droppedTopics.length} dropped).`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
