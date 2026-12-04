import { describe, expect, it } from "vitest";
import { visitorHash } from "./visitor";

describe("worker/lib/visitor", () => {
  it("is deterministic for same inputs and changes across days", async () => {
    const h1 = await visitorHash("203.0.113.5", "secret-1", "2026-12-04");
    const h2 = await visitorHash("203.0.113.5", "secret-1", "2026-12-04");
    const hNextDay = await visitorHash("203.0.113.5", "secret-1", "2026-12-05");

    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(hNextDay);
    expect(h1).not.toContain("203.0.113.5");
  });
});
