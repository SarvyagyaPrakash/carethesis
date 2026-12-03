// Extends the Wrangler-generated Env with secrets and local-only flags
// that are set via .dev.vars (local) or `wrangler secret put` (production).
interface Env {
  GROQ_API_KEY: string;
  HF_TOKEN: string;
  ADMIN_TOKEN: string;
  ENABLE_DIAGNOSTICS: string;
}
