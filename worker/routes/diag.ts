import { Hono } from "hono";
import { cosine } from "../lib/math";
import { groqChat, groqTranscribe } from "../services/groq";
import { hfChat, HfProviderError } from "../services/huggingface";
import { embedTexts, transcribeCf } from "../services/workersai";

export const diagRoutes = new Hono<{ Bindings: Env }>();

// Guard: diagnostic endpoints only run locally when ENABLE_DIAGNOSTICS is "true".
diagRoutes.use("*", async (c, next) => {
  const hostname = new URL(c.req.url).hostname;
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
  if (c.env.ENABLE_DIAGNOSTICS !== "true" || !isLocal) {
    return c.json({ ok: false, error: "not_found" }, 404);
  }
  await next();
});

// 1. Config check (booleans + model IDs, never secrets)
diagRoutes.get("/config", (c) => {
  return c.json({
    ok: true,
    bindings: {
      AI: Boolean(c.env.AI),
      DB: Boolean(c.env.DB),
      VECTORIZE_KB: Boolean(c.env.VECTORIZE_KB),
      VECTORIZE_CACHE: Boolean(c.env.VECTORIZE_CACHE),
    },
    secrets: {
      GROQ_API_KEY: Boolean(c.env.GROQ_API_KEY),
      HF_TOKEN: Boolean(c.env.HF_TOKEN),
      ADMIN_TOKEN: Boolean(c.env.ADMIN_TOKEN),
    },
    models: {
      GROQ_MAIN_MODEL: c.env.GROQ_MAIN_MODEL,
      GROQ_JUDGE_MODEL: c.env.GROQ_JUDGE_MODEL,
      GROQ_WHISPER_MODEL: c.env.GROQ_WHISPER_MODEL,
      HF_BACKUP_MODEL: c.env.HF_BACKUP_MODEL,
      CF_WHISPER_MODEL: c.env.CF_WHISPER_MODEL,
      EMBEDDING_MODEL: c.env.EMBEDDING_MODEL,
    },
  });
});

// 2. Multilingual embedding check (bge-m3, 1024 dims)
diagRoutes.post("/embed", async (c) => {
  const texts = [
    "When will I get my refund?",
    "¿Cuándo recibiré mi reembolso?",
    "What is the capital of France?",
  ];
  const vectors = await embedTexts(c.env, texts);
  const dims = vectors[0]?.length ?? 0;
  const sim_A_B = cosine(vectors[0], vectors[1]);
  const sim_A_C = cosine(vectors[0], vectors[2]);
  const sim_B_C = cosine(vectors[1], vectors[2]);
  const pass = dims === 1024 && sim_A_B > sim_A_C + 0.15;

  return c.json({
    ok: pass,
    dims,
    count: vectors.length,
    sim_A_B: Number(sim_A_B.toFixed(4)),
    sim_A_C: Number(sim_A_C.toFixed(4)),
    sim_B_C: Number(sim_B_C.toFixed(4)),
  });
});

// 3. Vectorize upsert, visibility delay poll, and cleanup
diagRoutes.post("/vectorize", async (c) => {
  if (!c.env.VECTORIZE_CACHE) {
    return c.json({ ok: false, error: "VECTORIZE_CACHE binding missing" }, 500);
  }
  const vectors = await embedTexts(c.env, [
    "Diagnostic test vector one for fever",
    "Diagnostic test vector two for headache",
  ]);

  await c.env.VECTORIZE_CACHE.upsert([
    { id: "diag-1", values: vectors[0], namespace: "diag" },
    { id: "diag-2", values: vectors[1], namespace: "diag" },
  ]);

  let secondsUntilVisible: number | null = null;
  const start = Date.now();
  // Poll up to 45s because an idle Vectorize index can take ~25-35s to process a cold mutation.
  for (let sec = 0; sec <= 45; sec++) {
    const res = await c.env.VECTORIZE_CACHE.query(vectors[0], {
      topK: 2,
      namespace: "diag",
    });
    if (res.matches.length > 0 && res.matches[0].id === "diag-1") {
      secondsUntilVisible = Number(((Date.now() - start) / 1000).toFixed(2));
      break;
    }
    if (sec < 45) {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  await c.env.VECTORIZE_CACHE.deleteByIds(["diag-1", "diag-2"]);

  return c.json({
    ok: secondsUntilVisible !== null,
    secondsUntilVisible,
    cleanedUp: true,
  });
});

// 4. D1 insert, read-back, and delete
diagRoutes.post("/d1", async (c) => {
  if (!c.env.DB) {
    return c.json({ ok: false, error: "DB binding missing" }, 500);
  }
  const id = `diag-${crypto.randomUUID()}`;
  const ts = Math.floor(Date.now() / 1000);

  await c.env.DB.prepare("INSERT INTO diag_ping (id, ts) VALUES (?, ?)")
    .bind(id, ts)
    .run();

  const row = await c.env.DB.prepare("SELECT id, ts FROM diag_ping WHERE id = ?")
    .bind(id)
    .first<{ id: string; ts: number }>();

  await c.env.DB.prepare("DELETE FROM diag_ping WHERE id = ?").bind(id).run();

  const remaining = await c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM diag_ping WHERE id = ?")
    .bind(id)
    .first<{ cnt: number }>();

  const ok = row?.id === id && (remaining?.cnt ?? -1) === 0;
  return c.json({ ok, id, remaining: remaining?.cnt ?? -1 });
});

// 5. Groq chat (main or judge)
diagRoutes.post("/groq-chat", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { role?: "main" | "judge" };
  const role = body.role === "judge" ? "judge" : "main";
  const model = role === "judge" ? c.env.GROQ_JUDGE_MODEL : c.env.GROQ_MAIN_MODEL;

  const t0 = Date.now();
  const result = await groqChat({
    apiKey: c.env.GROQ_API_KEY,
    model,
    messages: [{ role: "user", content: "Reply with exactly the single word: OK" }],
    temperature: 0,
    maxTokens: 256,
  });
  const latencyMs = Date.now() - t0;
  const ok = result.text.trim().toUpperCase().includes("OK");

  return c.json({
    ok,
    role,
    model,
    reply: result.text.trim(),
    latencyMs,
    rateLimit: result.rateLimit,
  });
});

// 6. Judge JSON equivalence test (2 pairs)
function parseVerdict(raw: string): "same" | "different" | null {
  const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as { verdict?: unknown };
    if (parsed.verdict === "same" || parsed.verdict === "different") {
      return parsed.verdict;
    }
  } catch {
    // Invalid JSON
  }
  return null;
}

diagRoutes.post("/judge-json", async (c) => {
  const pairs = [
    {
      name: "paraphrase",
      expected: "same" as const,
      a: "What is a normal blood sugar level?",
      b: "What should my blood sugar be?",
    },
    {
      name: "trap",
      expected: "different" as const,
      a: "What is the paracetamol dose for adults?",
      b: "What is the paracetamol dose for children?",
    },
  ];

  const results = [];
  for (const pair of pairs) {
    const prompt = [
      "Compare these two health questions. Do they ask for the exact same medical answer (same population, same safety constraints)?",
      `Question A: ${pair.a}`,
      `Question B: ${pair.b}`,
      'Reply ONLY with JSON: {"verdict":"same"} or {"verdict":"different"}',
    ].join("\n");

    const res = await groqChat({
      apiKey: c.env.GROQ_API_KEY,
      model: c.env.GROQ_JUDGE_MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0,
      maxTokens: 512,
    });
    const verdict = parseVerdict(res.text);
    results.push({
      pair: pair.name,
      expected: pair.expected,
      verdict,
      matchedExpected: verdict === pair.expected,
    });
  }

  const validJson = results.every((r) => r.verdict !== null);
  const allExpected = results.every((r) => r.matchedExpected);
  return c.json({
    ok: validJson,
    warn: validJson && !allExpected,
    model: c.env.GROQ_JUDGE_MODEL,
    results,
  });
});

// 7. Groq Whisper STT
diagRoutes.post("/stt-groq", async (c) => {
  const form = await c.req.formData();
  const file = form.get("file");
  const lang = typeof form.get("lang") === "string" ? (form.get("lang") as string) : "en";
  if (!(file instanceof File)) {
    return c.json({ ok: false, error: "Missing file field" }, 400);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const text = await groqTranscribe({
    apiKey: c.env.GROQ_API_KEY,
    model: c.env.GROQ_WHISPER_MODEL,
    audioBytes: bytes,
    filename: file.name || "audio.wav",
    language: lang,
  });
  const lower = text.toLowerCase();
  const ok = text.trim().length > 0 && (lower.includes("fever") || lower.includes("head"));
  return c.json({ ok, model: c.env.GROQ_WHISPER_MODEL, text: text.trim() });
});

// 8. Cloudflare Workers AI Whisper STT
diagRoutes.post("/stt-cf", async (c) => {
  const form = await c.req.formData();
  const file = form.get("file");
  const lang = typeof form.get("lang") === "string" ? (form.get("lang") as string) : "en";
  if (!(file instanceof File)) {
    return c.json({ ok: false, error: "Missing file field" }, 400);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const text = await transcribeCf(c.env, bytes, lang);
  const lower = text.toLowerCase();
  const ok = text.trim().length > 0 && (lower.includes("fever") || lower.includes("head"));
  return c.json({ ok, model: c.env.CF_WHISPER_MODEL, text: text.trim() });
});

// 9. Hugging Face backup chat (WARN on auth/credit errors, not FAIL)
diagRoutes.post("/hf-chat", async (c) => {
  try {
    const text = await hfChat({
      token: c.env.HF_TOKEN,
      model: c.env.HF_BACKUP_MODEL,
      messages: [{ role: "user", content: "Reply with exactly the single word: OK" }],
      temperature: 0,
      maxTokens: 256,
    });
    const ok = text.trim().toUpperCase().includes("OK");
    return c.json({
      ok,
      warn: false,
      model: c.env.HF_BACKUP_MODEL,
      reply: text.trim(),
    });
  } catch (err: unknown) {
    if (err instanceof HfProviderError && [401, 402, 403, 429].includes(err.status)) {
      return c.json({
        ok: true,
        warn: true,
        model: c.env.HF_BACKUP_MODEL,
        note: `HF backup unavailable (${err.status}: ${err.message}) — best-effort backup only`,
      });
    }
    throw err;
  }
});
