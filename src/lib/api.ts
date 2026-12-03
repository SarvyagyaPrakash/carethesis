import type { HealthResponse } from "../../shared/types";

// Fetches the Worker health endpoint to check bindings and secret presence.
export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Health check failed with HTTP ${res.status}`);
  }
  return (await res.json()) as HealthResponse;
}
