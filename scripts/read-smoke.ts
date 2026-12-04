import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ReadPageResponse } from "../shared/types";

const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://localhost:5173";

async function main(): Promise<void> {
  const dir = resolve("eval/reading-samples");
  if (!existsSync(dir)) {
    console.log("No eval/reading-samples/ directory found — skipping read-smoke.");
    return;
  }

  const files = (await readdir(dir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
  if (files.length === 0) {
    console.log("No images in eval/reading-samples/ — skipping read-smoke.");
    return;
  }

  for (const name of files) {
    const full = join(dir, name);
    let sendPath = full;
    let mime = name.toLowerCase().endsWith(".png")
      ? "image/png"
      : name.toLowerCase().endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";

    if (process.platform === "darwin" && !name.toLowerCase().endsWith(".webp")) {
      const tmp = join(tmpdir(), `carethesis-${Date.now()}-${name}.jpg`);
      try {
        execFileSync("sips", ["-Z", "2000", "-s", "format", "jpeg", full, "--out", tmp], {
          stdio: "ignore",
        });
        sendPath = tmp;
        mime = "image/jpeg";
      } catch {
        // Fallback to original file
      }
    }

    const bytes = new Uint8Array(await readFile(sendPath));
    const form = new FormData();
    form.append("image", new Blob([bytes], { type: mime }), name);

    const t0 = Date.now();
    const res = await fetch(`${BASE_URL}/api/read-page`, { method: "POST", body: form });
    const ms = Date.now() - t0;
    const data = (await res.json()) as ReadPageResponse & { error?: string; message?: string };

    if (!res.ok || !data.ok) {
      console.log(`${name}: FAIL (${res.status} ${data.error ?? data.message})`);
      continue;
    }

    const badBoxes = data.lines.filter(
      (l) =>
        l.box &&
        (l.box[0] < 0 || l.box[1] < 0 || l.box[2] > 1000 || l.box[3] > 1000 || l.box[0] >= l.box[2] || l.box[1] >= l.box[3]),
    ).length;
    const kinds = data.lines.reduce<Record<string, number>>((acc, l) => {
      acc[l.kind] = (acc[l.kind] ?? 0) + 1;
      return acc;
    }, {});

    console.log(
      `${name}: legibility=${data.legibility} species=${data.patientSpecies} provider=${data.provider} (${data.model}) ms=${ms} lines=${data.lines.length} badBoxes=${badBoxes} kinds=${JSON.stringify(kinds)}`,
    );
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
