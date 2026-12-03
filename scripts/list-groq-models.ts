// Lists all available Groq models and verifies Carethesis's default model IDs exist.
// Run via: npm run groq:models (loads .dev.vars via tsx --env-file=.dev.vars).

const MAIN_MODEL = "qwen/qwen3.8-27b";
const JUDGE_MODEL = "openai/gpt-oss-20b";
const WHISPER_MODEL = "whisper-large-v3-turbo";

interface GroqModelsResponse {
  data?: Array<{ id: string; owned_by?: string; context_window?: number }>;
  error?: { message?: string };
}

async function main(): Promise<void> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.error("GROQ_API_KEY is not set in environment.");
    process.exit(1);
  }

  const res = await fetch("https://api.groq.com/openai/v1/models", {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  const body = (await res.json()) as GroqModelsResponse;
  if (!res.ok || !body.data) {
    console.error("Failed to fetch Groq models:", body.error?.message ?? res.status);
    process.exit(1);
  }

  const ids = body.data.map((m) => m.id).sort((a, b) => a.localeCompare(b));
  const idSet = new Set(ids);

  console.log(`Found ${ids.length} Groq models:\n`);
  for (const id of ids) {
    const tags: string[] = [];
    if (id === MAIN_MODEL) tags.push("DEFAULT:main");
    if (id === JUDGE_MODEL) tags.push("DEFAULT:judge");
    if (id === WHISPER_MODEL) tags.push("DEFAULT:whisper");
    if (id.startsWith("whisper-") && id !== WHISPER_MODEL) tags.push("whisper-*");
    const suffix = tags.length > 0 ? `  <-- [${tags.join(", ")}]` : "";
    console.log(`  ${id}${suffix}`);
  }

  const required = [MAIN_MODEL, JUDGE_MODEL, WHISPER_MODEL];
  const missing = required.filter((id) => !idSet.has(id));
  if (missing.length > 0) {
    console.error(`\nMissing required default model(s): ${missing.join(", ")}`);
    process.exit(1);
  }

  console.log("\nAll default Groq models are available.");
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
