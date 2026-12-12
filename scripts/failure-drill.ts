const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://localhost:5173";

async function postAsk(body: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(`${BASE_URL}/api/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json().catch(() => null)) as Record<string, unknown> | null };
}

async function main() {
  console.log(`Running failure drills against ${BASE_URL}...`);
  const results: Array<{ drill: string; status: string; note: string }> = [];

  // 1. Judge failing -> blue label, not cached (judge: "failed")
  const d1 = await postAsk(
    { question: "What does hemoglobin measure?", lang: "en", hasFile: false },
    { "X-Debug-Force-Judge-Fail": "1" },
  );
  const d1Ok = d1.status === 200 && d1.data?.label === "blue" && d1.data?.judge === "failed";
  results.push({
    drill: "1. Judge fail -> blue & uncached",
    status: d1Ok ? "PASS" : "FAIL",
    note: `http=${d1.status}, label=${d1.data?.label}, judge=${d1.data?.judge}`,
  });

  // 2. Main Groq failing -> Hugging Face backup attempt (or clean 503 if HF out of credits)
  const d2 = await postAsk(
    { question: "What causes dehydration?", lang: "en", hasFile: false },
    { "X-Debug-Force-Groq-Fail": "1" },
  );
  const d2Ok =
    (d2.status === 200 && d2.data?.usedBackupModel === true) ||
    (d2.status === 503 && d2.data?.error === "upstream_unavailable");
  results.push({
    drill: "2. Groq fail -> backup or clean 503",
    status: d2Ok ? "PASS" : "FAIL",
    note: `http=${d2.status}, usedBackup=${d2.data?.usedBackupModel}, error=${d2.data?.error ?? "none"}`,
  });

  // 3. Invalid user key -> 401 clean error, key never echoed
  const d3 = await postAsk(
    { question: "What is fever?", lang: "en", hasFile: false },
    { "X-User-Llm-Provider": "groq", "X-User-Llm-Key": "gsk_drill_invalid_secret_999" },
  );
  const raw3 = JSON.stringify(d3.data);
  const d3Ok = d3.status === 401 && d3.data?.error === "user_key_rejected" && !raw3.includes("drill_invalid");
  results.push({
    drill: "3. Invalid user key -> 401 without echo",
    status: d3Ok ? "PASS" : "FAIL",
    note: `http=${d3.status}, error=${d3.data?.error}`,
  });

  // 4. Empty passages with hasFile=true -> instant insufficient (no 500)
  const d4 = await postAsk({ question: "explain", lang: "en", hasFile: true, passages: [] });
  const d4Ok = d4.status === 200 && d4.data?.kind === "insufficient";
  results.push({
    drill: "4. Empty file passages -> safe insufficient",
    status: d4Ok ? "PASS" : "FAIL",
    note: `http=${d4.status}, kind=${d4.data?.kind}`,
  });

  console.table(results);
  const failed = results.filter((r) => r.status === "FAIL").length;
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
