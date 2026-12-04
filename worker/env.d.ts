// Extends the Wrangler-generated Env with secrets, local-only flags,
// and optional bindings that are provisioned in Stage 10.
interface Env {
  GROQ_API_KEY: string;
  HF_TOKEN: string;
  ADMIN_TOKEN: string;
  ENABLE_DIAGNOSTICS: string;
  DAILY_LIMIT_OVERRIDE?: string;
  DAILY_READ_LIMIT_OVERRIDE?: string;
  DB?: D1Database;
  VECTORIZE_KB?: VectorizeIndex;
  VECTORIZE_CACHE?: VectorizeIndex;
}

// Minimal type for node:buffer provided at runtime by Cloudflare's nodejs_compat flag.
declare module "node:buffer" {
  export class Buffer {
    static from(data: Uint8Array): { toString(encoding: "base64"): string };
  }
}
