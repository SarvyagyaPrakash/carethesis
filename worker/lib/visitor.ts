// Produces a daily rotating HMAC-SHA-256 hash of the visitor IP so raw IPs are never stored.
export async function visitorHash(
  ip: string,
  secret: string,
  dayString: string,
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret || "carethesis-dev-salt"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${ip}|${dayString}`));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
