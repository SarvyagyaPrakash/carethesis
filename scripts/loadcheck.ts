const LIVE_URL = process.env.LIVE_URL ?? "https://carethesis.carethesis.workers.dev";

async function main() {
  console.log(`Running loadcheck (60 requests, concurrency=4) against ${LIVE_URL}...`);
  const latencies: number[] = [];
  let okCount = 0;
  let err5xx = 0;
  let cf1102 = 0;
  let errOther = 0;

  const jobs = Array.from({ length: 60 }, (_, i) => i);
  let cursor = 0;

  async function worker() {
    while (cursor < jobs.length) {
      const idx = cursor++;
      const mod = idx % 4;
      const t0 = performance.now();
      let res: Response;
      if (mod === 0) {
        res = await fetch(`${LIVE_URL}/api/stats`);
      } else if (mod === 1) {
        res = await fetch(`${LIVE_URL}/api/ask`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: "I have severe chest pain", lang: "en", hasFile: false }),
        });
      } else {
        res = await fetch(`${LIVE_URL}/api/health`);
      }
      latencies.push(Math.round(performance.now() - t0));
      const text = await res.text();
      if (res.status >= 200 && res.status < 300) okCount++;
      else if (res.status >= 500) {
        err5xx++;
        if (text.includes("1102")) cf1102++;
      } else errOther++;
      await new Promise((r) => setTimeout(r, 900));
    }
  }

  await Promise.all([worker(), worker(), worker(), worker()]);
  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  console.log({ total: 60, okCount, err5xx, cf1102, errOther, p50Ms: p50, p95Ms: p95 });
  if (err5xx > 0 || cf1102 > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
