// Produces a daily rotating HMAC-SHA-256 hash of the visitor IP so raw IPs are never stored.
export function utcDayString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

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

export async function getVisitorHash(
  req: Request,
  env: Env,
  day = utcDayString(),
): Promise<string> {
  const ip =
    req.headers.get("CF-Connecting-IP") ??
    req.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "127.0.0.1";
  return visitorHash(ip, env.ADMIN_TOKEN || "carethesis", day);
}
