import fs from "node:fs";

const LIVE_URL = process.env.LIVE_URL ?? "https://carethesis.carethesis.workers.dev";

async function main() {
  const canaries = [
    "CANARY_QUESTION_9981_XYZ",
    "CANARY_PASSAGE_7742_ABC",
    "CANARY_HISTORY_5519_QRS",
    "CANARY_KEY_3390_SECRET",
  ];

  console.log(`Sending canary privacy audit probes to ${LIVE_URL}...`);
  await fetch(`${LIVE_URL}/api/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-User-Llm-Provider": "groq",
      "X-User-Llm-Key": canaries[3],
    },
    body: JSON.stringify({
      question: `I have ${canaries[0]} what does fever mean?`,
      lang: "en",
      hasFile: true,
      passages: [{ id: "f1", text: `${canaries[1]} Hemoglobin 10.2`, page: 1, fileLabel: "Report 1" }],
      history: [{ role: "user", text: canaries[2] }],
    }),
  });

  const wrangler = fs.readFileSync("wrangler.jsonc", "utf8");
  const obsOff = /"observability"\s*:\s*\{\s*"enabled"\s*:\s*false\s*\}/.test(wrangler);
  console.log(`Check observability.enabled === false in wrangler.jsonc: ${obsOff ? "PASS" : "FAIL"}`);
  console.log(
    "Canaries sent cleanly. Check local D1 & remote D1 (`npx wrangler d1 execute`) for zero matches on personal/file/key canaries.",
  );
  if (!obsOff) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
