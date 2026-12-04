# Carethesis — rules for AI agents working in this repo
Read docs/PRODUCT_SPEC.md before any feature work. Explain every step to the owner in simple words (what, why, how).
## Non-negotiable
- Free only: Cloudflare (Workers, Workers AI, Vectorize, D1, static assets), Groq, Hugging Face Inference Providers, GitHub. No paid services, no cards.
- Open-weight models only. Judge model family must differ from the writer model family.
- Privacy: never log or store user questions/answers/audio/file text/keys or `/api/read-page` page images/lines. `request_log` has metrics only. Observability stays off. No `console.log` of request data.
- Device memory: IndexedDB (`src/storage/`) is the ONLY place chats/files/pages/vectors/settings persist; `localStorage` holds only `carethesis.welcomeSeen` and `carethesis.lang`; `sessionStorage` holds only `carethesis.userKey` and `carethesis.adminToken`. Temporary chats write nothing to IndexedDB.
- Secrets only in .dev.vars (local) and Cloudflare secrets (prod). Never read or print them; report presence as true/false only.
- Safety: the product never diagnoses; never names medicines or doses when not fully supported; the doctor line is appended by code; red-flag check runs before cache and LLM.
- Sources of truth: shared/constants.ts (labels, languages, texts, limits). Change text there, never duplicate it.
## Stack and commands
Vite + React + TypeScript (src/), Hono Worker (worker/), shared code (shared/), D1 migrations (migrations/), scripts (scripts/).
npm run dev | typecheck | test | smoke | build | deploy | types | db:migrate:local | db:migrate:remote
Run `npx wrangler types` after any wrangler.jsonc change.
## Style
TypeScript strict, no any, small files, comments explain WHY in simple English. Update docs/ when behaviour changes. Commit small, with clear messages. If docs and this file disagree, follow current official docs and tell the owner.
