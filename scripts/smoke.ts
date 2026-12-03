import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://localhost:5173";

type Status = "PASS" | "FAIL" | "WARN";

interface CheckRow {
  check: string;
  result: Status;
  ms: number;
  note: string;
}

function parseSkips(): Set<string> {
  const skips = new Set<string>();
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--skip=")) {
      for (const item of arg.slice(7).split(",")) {
        if (item.trim()) skips.add(item.trim().toLowerCase());
      }
    }
  }
  return skips;
}

async function postJson<T>(path: string, body: unknown = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await res.json()) as T;
}

async function postAudio<T>(path: string, audioBytes: Uint8Array): Promise<T> {
  const form = new FormData();
  const copy = new Uint8Array(audioBytes);
  form.append("file", new Blob([copy], { type: "audio/wav" }), "hello-en.wav");
  form.append("lang", "en");
  const res = await fetch(`${BASE_URL}${path}`, { method: "POST", body: form });
  return (await res.json()) as T;
}

async function runCheck(
  name: string,
  fn: () => Promise<{ result: Status; note: string }>,
): Promise<CheckRow> {
  const t0 = Date.now();
  try {
    const out = await fn();
    return { check: name, result: out.result, ms: Date.now() - t0, note: out.note };
  } catch (err: unknown) {
    return {
      check: name,
      result: "FAIL",
      ms: Date.now() - t0,
      note: err instanceof Error ? err.message : String(err),
    };
  }
}

async function main(): Promise<void> {
  const skips = parseSkips();
  const rows: CheckRow[] = [];

  // 1. Config
  rows.push(
    await runCheck("1. diag/config", async () => {
      const res = await fetch(`${BASE_URL}/api/diag/config`);
      const data = (await res.json()) as {
        ok: boolean;
        bindings?: Record<string, boolean>;
        secrets?: Record<string, boolean>;
      };
      const allBindings = data.bindings && Object.values(data.bindings).every(Boolean);
      const allSecrets = data.secrets && Object.values(data.secrets).every(Boolean);
      const ok = Boolean(data.ok && allBindings && allSecrets);
      return {
        result: ok ? "PASS" : "FAIL",
        note: ok
          ? "All 4 bindings and 3 secrets present"
          : "Missing binding or secret in config",
      };
    }),
  );

  // 2. Embed
  rows.push(
    await runCheck("2. diag/embed", async () => {
      const data = await postJson<{
        ok: boolean;
        dims?: number;
        sim_A_B?: number;
        sim_A_C?: number;
      }>("/api/diag/embed");
      return {
        result: data.ok ? "PASS" : "FAIL",
        note: `dims=${data.dims}, sim(en,es)=${data.sim_A_B}, sim(en,unrelated)=${data.sim_A_C}`,
      };
    }),
  );

  // 3. Vectorize
  rows.push(
    await runCheck("3. diag/vectorize", async () => {
      const data = await postJson<{
        ok: boolean;
        secondsUntilVisible?: number | null;
        error?: string;
      }>("/api/diag/vectorize");
      return {
        result: data.ok ? "PASS" : "FAIL",
        note: data.ok
          ? `Visible in ${data.secondsUntilVisible}s and cleaned up`
          : data.error ?? "Vector not visible within 30s",
      };
    }),
  );

  // 4. D1
  rows.push(
    await runCheck("4. diag/d1", async () => {
      const data = await postJson<{ ok: boolean; remaining?: number; error?: string }>(
        "/api/diag/d1",
      );
      return {
        result: data.ok ? "PASS" : "FAIL",
        note: data.ok
          ? `Inserted, read back, deleted (remaining=${data.remaining})`
          : data.error ?? "D1 check failed",
      };
    }),
  );

  // 5a. Groq main
  rows.push(
    await runCheck("5a. groq-chat (main)", async () => {
      const data = await postJson<{ ok: boolean; model?: string; reply?: string }>(
        "/api/diag/groq-chat",
        { role: "main" },
      );
      return {
        result: data.ok ? "PASS" : "FAIL",
        note: `${data.model} replied "${data.reply ?? ""}"`,
      };
    }),
  );

  // 5b. Groq judge
  rows.push(
    await runCheck("5b. groq-chat (judge)", async () => {
      const data = await postJson<{ ok: boolean; model?: string; reply?: string }>(
        "/api/diag/groq-chat",
        { role: "judge" },
      );
      return {
        result: data.ok ? "PASS" : "FAIL",
        note: `${data.model} replied "${data.reply ?? ""}"`,
      };
    }),
  );

  // 6. Judge JSON
  rows.push(
    await runCheck("6. diag/judge-json", async () => {
      const data = await postJson<{
        ok: boolean;
        warn?: boolean;
        results?: Array<{ pair: string; verdict: string | null }>;
      }>("/api/diag/judge-json");
      const summary = (data.results ?? []).map((r) => `${r.pair}=${r.verdict}`).join(", ");
      const result: Status = !data.ok ? "FAIL" : data.warn ? "WARN" : "PASS";
      return { result, note: `Valid JSON (${summary})` };
    }),
  );

  // 7 & 8. STT
  if (!skips.has("stt")) {
    const wavPath = resolve("scripts/fixtures/hello-en.wav");
    const audioBytes = new Uint8Array(await readFile(wavPath));

    rows.push(
      await runCheck("7. diag/stt-groq", async () => {
        const data = await postAudio<{ ok: boolean; text?: string }>("/api/diag/stt-groq", audioBytes);
        return {
          result: data.ok ? "PASS" : "FAIL",
          note: `Transcribed: "${data.text ?? ""}"`,
        };
      }),
    );

    rows.push(
      await runCheck("8. diag/stt-cf", async () => {
        const data = await postAudio<{ ok: boolean; text?: string }>("/api/diag/stt-cf", audioBytes);
        return {
          result: data.ok ? "PASS" : "FAIL",
          note: `Transcribed: "${data.text ?? ""}"`,
        };
      }),
    );
  }

  // 9. HF backup
  if (!skips.has("hf")) {
    rows.push(
      await runCheck("9. diag/hf-chat", async () => {
        const data = await postJson<{
          ok: boolean;
          warn?: boolean;
          model?: string;
          reply?: string;
          note?: string;
        }>("/api/diag/hf-chat");
        const result: Status = !data.ok ? "FAIL" : data.warn ? "WARN" : "PASS";
        return {
          result,
          note: data.note ?? `${data.model} replied "${data.reply ?? ""}"`,
        };
      }),
    );
  }

  console.log(`\nSmoke test against ${BASE_URL}\n`);
  console.log("CHECK                    | RESULT | MS     | NOTE");
  console.log("-------------------------+--------+--------+-------------------------------------------");
  for (const r of rows) {
    console.log(
      `${r.check.padEnd(24)} | ${r.result.padEnd(6)} | ${String(r.ms).padStart(6)} | ${r.note}`,
    );
  }

  const failed = rows.some((r) => r.result === "FAIL");
  if (failed) {
    console.error("\nOne or more smoke checks FAILED.");
    process.exit(1);
  }
  console.log("\nAll smoke checks completed with 0 FAILs.");
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
