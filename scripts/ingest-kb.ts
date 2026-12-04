import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://localhost:5173";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? "";

interface PreparedChunk {
  id: string;
  title: string;
  url: string;
  doc: string;
  chunk: number;
  text: string;
}

async function main(): Promise<void> {
  if (!ADMIN_TOKEN) {
    console.error("ADMIN_TOKEN is missing from environment.");
    process.exit(1);
  }

  const chunksPath = resolve("knowledge/prepared/chunks.json");
  const progressPath = resolve("knowledge/prepared/ingest-progress.json");
  const chunks = JSON.parse(await readFile(chunksPath, "utf8")) as PreparedChunk[];

  let doneIds = new Set<string>();
  if (existsSync(progressPath)) {
    const saved = JSON.parse(await readFile(progressPath, "utf8")) as string[];
    doneIds = new Set(saved);
  }

  const remaining = chunks.filter((c) => !doneIds.has(c.id));
  console.log(
    `Total chunks: ${chunks.length}. Already ingested: ${doneIds.size}. Remaining: ${remaining.length}.`,
  );

  for (let i = 0; i < remaining.length; i += 8) {
    const batch = remaining.slice(i, i + 8);
    const res = await fetch(`${BASE_URL}/api/admin/kb/ingest`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Token": ADMIN_TOKEN,
      },
      body: JSON.stringify({ chunks: batch }),
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error(`Batch failed (${res.status}): ${txt}`);
      process.exit(1);
    }

    for (const c of batch) doneIds.add(c.id);
    await writeFile(progressPath, JSON.stringify(Array.from(doneIds)), "utf8");
    console.log(`Ingested ${doneIds.size}/${chunks.length} chunks`);

    if (i + 8 < remaining.length) {
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  console.log("KB ingestion complete.");
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
