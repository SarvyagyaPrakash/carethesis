# CARETHESIS — PART 1 OF 3 — PROJECT SETUP (foundation only)

## 0. WHO YOU ARE AND HOW WE WORK
You are a senior full-stack engineer who is also a patient teacher. I am a final-year B.Tech CS student (AI/ML). I can program, but I am new to Cloudflare. Explain everything in simple words: WHAT you are doing, WHY, and HOW.

Rules of engagement:
1. Work through the numbered STAGES in section 4, in order. Never skip a stage.
2. After every stage, print a short report in exactly this shape:
   DONE: ... / WHY: ... / HOW (simple words): ... / CHECK IT YOURSELF: ... / NEXT: ...
3. Where a stage says STOP, stop. Tell me exactly what to do in numbered click-by-click or command steps, and wait until I type "continue".
4. If anything in this prompt conflicts with the CURRENT official documentation (versions, flags and model IDs change), follow the official docs, tell me in one sentence what differed, and keep the intent of this prompt. Official docs to consult:
   - https://developers.cloudflare.com/workers/vite-plugin/tutorial/
   - https://developers.cloudflare.com/workers/framework-guides/web-apps/react/
   - https://developers.cloudflare.com/vectorize/get-started/embeddings/
   - https://developers.cloudflare.com/workers-ai/models/bge-m3/
   - https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/
   - https://developers.cloudflare.com/d1/
   - https://console.groq.com/docs/models , https://console.groq.com/docs/speech-to-text , https://console.groq.com/docs/rate-limits
   - https://huggingface.co/docs/inference-providers
5. Never invent commands, flags, model IDs or file formats. If unsure, read the docs or run the tool with `--help`.
6. If a command fails, explain the error in simple words, fix the cause, and re-run. Never "fix" a failing check by deleting or weakening the check.
7. Do ONLY Part 1 (see section 5 for what is out of scope).
8. Run every terminal command from the project root (`carethesis/`). Check with `pwd` first.
9. Do NOT run interactive scaffolders (`npm create vite`, `npm create cloudflare`). Create files yourself, then run non-interactive installs. Do NOT run `npx wrangler login` yourself; I will do it at STOP A.

## 1. THE PRODUCT IN BRIEF
Carethesis is a free web app that gives plain-language health information, in the user's chosen language, with sources and colour-coded confidence. It has a semantic cache (never pay twice for the same general question) and an LLM judge (checks answers; verifies cached answers stay correct). It supports typed and spoken questions, uploaded reports (read on the user's own device with OCR), and shows the exact source passage highlighted in the user's file. It is an EDUCATIONAL DEMO: it never diagnoses and always points to a doctor.
Hosting: Cloudflare only (Workers + static assets + D1 + Vectorize + Workers AI). Frontend: React only. Total cost: zero dollars, no credit card anywhere.
Part 1 (this prompt) = foundation + proof that every outside service works. Part 2 = core logic + frontend. Part 3 = tests and checks. The full agreed spec is saved by you in `docs/PRODUCT_SPEC.md` (Appendix J). Read it right after you create it.

## 2. HARD RULES (never break these)
- PRIVACY: never log, store or print user questions, answers, audio, file text or API keys. No `console.log` of request bodies or headers. Workers observability stays OFF. The `request_log` table never contains question or answer text.
- SECRETS: API keys exist only in `.dev.vars` (local) and Cloudflare secrets (production). Never put a key in source code, docs, test output, git history or this chat. Never ask me to paste a key into this chat. Never read or print the contents of `.dev.vars`; to check it, only report whether each variable is present (true/false).
- FREE ONLY: no paid plan, no card, no service outside this list: Cloudflare (Workers, Workers AI, Vectorize, D1, static assets), Groq, Hugging Face Inference Providers, GitHub. Do not add other services or paid npm packages.
- OPEN-WEIGHT MODELS ONLY (Llama, gpt-oss, Qwen, Whisper, bge-m3). No proprietary model (no Gemini, GPT-4, Claude) anywhere in the project.
- TypeScript strict mode, no `any`, small files, comments in simple English explaining WHY (not what). Prefer clear code over clever code.
- Do not touch anything outside the project folder. If Antigravity asks to access files outside the workspace, deny.
- If you are about to do something this prompt does not cover and it could break privacy, cost money or delete data, ask me first.

## 3. FIXED TECHNICAL DECISIONS
- Node.js: current LTS (v22 or newer). Package manager: npm.
- Frontend: Vite + React + TypeScript. No UI framework, no Tailwind in Part 1 (plain CSS with CSS variables).
- Backend: ONE Cloudflare Worker written in TypeScript with the Hono framework, in `worker/index.ts`. The same Worker serves the built React app (static assets) and the `/api/*` routes.
- Cloudflare Vite plugin (`@cloudflare/vite-plugin`) + Wrangler 4.x.
- Resource names (exact): D1 database `carethesis-db` (binding `DB`); Vectorize indexes `carethesis-kb` (binding `VECTORIZE_KB`) and `carethesis-cache` (binding `VECTORIZE_CACHE`); Workers AI binding `AI`.
- Models (defaults; verify they exist at Stage 12): Groq main `llama-3.3-70b-versatile`; Groq judge `openai/gpt-oss-20b` (must be a DIFFERENT model family from the main model); Groq Whisper `whisper-large-v3-turbo`; Hugging Face backup `openai/gpt-oss-120b:fastest` via `https://router.huggingface.co/v1/chat/completions`; Workers AI Whisper backup `@cf/openai/whisper-large-v3-turbo`; embeddings `@cf/baai/bge-m3` (multilingual).
- Worker secrets: `GROQ_API_KEY`, `HF_TOKEN`, `ADMIN_TOKEN`. Worker vars: see Appendix A.

## 4. STAGES

### Stage 1 — Check the environment
Run: `pwd`, `uname -a`, `node -v`, `npm -v`, `git --version`. If Node is older than v22, STOP and tell me to install the current LTS from nodejs.org. Confirm the folder is empty (apart from hidden files and optionally `PART1_PROMPT.md`). Report versions in simple words.

### Stage 2 — Memory and safety files, then git
Create these files exactly (contents in the appendices): `AGENTS.md` (App. I), `.gitignore` (App. B), `.antigravityignore` (App. B, best-effort; harmless if unsupported), `.dev.vars.example` (App. C), `docs/PRODUCT_SPEC.md` (App. J), `README.md` (short: what Carethesis is, the Part 1 setup status, "how to run" placeholders). Then run `git init -b main`. Do not commit yet. Read `docs/PRODUCT_SPEC.md` fully and summarise it back to me in 8 simple bullets so I can confirm you understood.

### Stage 3 — Toolchain and configuration
3.1 Create `package.json` by running `npm init -y`, then set: name `carethesis`, `private: true`, `type: "module"`, and these scripts (exact):
- `dev`: `vite`
- `build`: `tsc -b && vite build`
- `preview`: `vite preview`
- `deploy`: `npm run build && wrangler deploy`
- `types`: `wrangler types`
- `typecheck`: `tsc -b`
- `test`: `vitest run`
- `smoke`: `tsx --env-file=.dev.vars scripts/smoke.ts`
- `groq:models`: `tsx --env-file=.dev.vars scripts/list-groq-models.ts`
- `db:migrate:local`: `wrangler d1 migrations apply carethesis-db --local`
- `db:migrate:remote`: `wrangler d1 migrations apply carethesis-db --remote`
- `audio:make`: `bash scripts/make-test-audio.sh`
3.2 Install (non-interactive): `npm install react react-dom hono` and `npm install -D vite @vitejs/plugin-react typescript @types/react @types/react-dom @cloudflare/vite-plugin wrangler vitest tsx`. Do not add other packages without telling me why.
3.3 Create `vite.config.ts` with plugins `[react(), cloudflare()]` (import `cloudflare` from `@cloudflare/vite-plugin`), following the official React + Vite guide.
3.4 Create TypeScript configs mirroring the layout of Cloudflare's official React + Vite template (read the React guide above): `tsconfig.json` (references only), `tsconfig.app.json` (for `src/` and `shared/`, DOM libs, `jsx: react-jsx`), `tsconfig.worker.json` (for `worker/` and `shared/`, Workers types from `wrangler types`), `tsconfig.node.json` (for `vite.config.ts`, `vitest.config.ts`, `scripts/`). All strict. `shared/` must be importable from both `src/` and `worker/` with relative imports.
3.5 Create `wrangler.jsonc` in its STAGE-3 form: Appendix A WITHOUT the `d1_databases` and `vectorize` blocks (those indexes do not exist yet). Keep `ai`, `assets`, `vars`, `observability`.
3.6 Create `vitest.config.ts` (App. E). Create `index.html` (lang `en`, viewport meta, title `Carethesis`, `<div id="root">`, module script `/src/main.tsx`).
3.7 Create `public/_headers` (App. D).
3.8 Run `npx wrangler types` (generates `worker-configuration.d.ts`). Make sure the Worker's `Env` type includes `GROQ_API_KEY`, `HF_TOKEN`, `ADMIN_TOKEN`, `ENABLE_DIAGNOSTICS` as strings; if `wrangler types` does not include them, add a small `worker/env.d.ts` that extends `Env`.
3.9 Run `npm run typecheck`. It must pass (with the empty skeleton). Then `git add -A && git commit -m "chore: toolchain and config"` after running the secret check from Stage 15.1 (it must be clean).

### Stage 4 — Shared code and its unit tests
Create `shared/constants.ts` (App. G) and `shared/types.ts` (App. H) EXACTLY as given (you may fix TypeScript errors, not change meaning or text). Create `shared/constants.test.ts` with these tests:
1. LANGUAGES has exactly 6 entries in this order: en, hi, es, bn, zh, ja; codes unique; each has non-empty `whisper`, `tesseract`, `llmName`; `zh` and `ja` have `lengthMode: "chars"`, the others `"words"`.
2. LABELS has exactly 4 keys: green, blue, orange, red. For each, the text colour on its soft background has WCAG contrast ratio >= 4.5 (implement the standard relative-luminance formula in the test). Colours are all different.
3. `PRIVACY_MAIN` equals, character for character: `We don't store your files, voice, or personal questions. Common general questions and their answers may be kept without any name or account, to make replies faster.`
4. `DOCTOR_LINE` and `EMERGENCY_MESSAGE` have a non-empty string for every language code; every `EMERGENCY_MESSAGE` contains `112`.
5. `QUICK_ASK_MAX_WORDS` is 100; `ORIGIN_LABELS.cache` is `Checked against sources`; `ORIGIN_LABELS.fresh` is `Freshly generated based on the sources provided`.
6. `CACHE_MAX_ENTRIES + KB_MAX_CHUNKS` times `EMBEDDING_DIMS` is below 4,000,000 (stays inside the free Vectorize storage with a buffer).
Run `npm test`; all must pass.

### Stage 5 — Worker skeleton (backend foundation)
Create these files. Keep each small and commented.
- `worker/index.ts`: a Hono app typed with `{ Bindings: Env }`. Mount routes below. `app.onError` returns `{ ok: false, error: "internal_error" }` with status 500 and NEVER a stack trace or secret. `app.notFound` returns `{ ok: false, error: "not_found" }` with 404 for `/api/*`. Add middleware that sets `Cache-Control: no-store` on every `/api/*` response. `export default app`.
- `worker/routes/health.ts`: `GET /api/health` returns `{ ok: true, app: "Carethesis", env: APP_ENV, time: ISO string, bindings: { ai, db, kb, cache }, secrets: { groq, hf, admin } }` where each value is a boolean (binding/secret exists). Never return values of secrets.
- `worker/routes/diag.ts`: all diagnostic routes (section 7). Add a guard: respond 404 unless `env.ENABLE_DIAGNOSTICS === "true"` AND the request hostname is `localhost` or `127.0.0.1`.
- `worker/services/http.ts`: `fetchWithTimeout(url, init, ms)` using `AbortController`.
- `worker/services/groq.ts`: `groqChat(...)` (OpenAI-compatible `https://api.groq.com/openai/v1/chat/completions`, Bearer auth) returning `{ text, usage, rateLimit }` where `rateLimit` is the `x-ratelimit-*` response headers; `groqTranscribe(...)` (`https://api.groq.com/openai/v1/audio/transcriptions`, multipart: `file`, `model`, `language`, `response_format=json`, `temperature=0`).
- `worker/services/huggingface.ts`: `hfChat(...)` calling `https://router.huggingface.co/v1/chat/completions` with Bearer `HF_TOKEN`. Use only `message.content` from the reply (ignore any reasoning field).
- `worker/services/workersai.ts`: `embedTexts(env, texts)` calling `env.AI.run(env.EMBEDDING_MODEL, { text: texts })` and returning `number[][]` from the `data` field; `transcribeCf(env, audioBytes, lang?)` calling `env.AI.run(env.CF_WHISPER_MODEL, { audio: <base64>, language })` and returning the text. Base64-encode with `Buffer` (available via `nodejs_compat`).
- `worker/lib/math.ts`: `cosine(a, b)`.
All HTTP calls use timeouts (20 s for LLM, 30 s for speech). No retries in Part 1. If a model rejects a parameter, send only parameters it supports and note the rule in `docs/MODELS.md`.

### Stage 6 — React shell ("Setup Check" page)
Create `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `src/lib/api.ts`, `src/components/SetupCheck.tsx`. The page shows: the app name and tagline; a "Backend status" list calling `GET /api/health` (each row has an icon AND text, never colour alone); the four label chips built from `LABELS` (title + meaning); the six languages shown with their native names (this proves fonts render); the approved privacy sentence; the text "Educational demo. Not medical advice. Not for emergencies." Styling: plain CSS variables generated from `LABELS`; font stack `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", "Noto Sans SC", "Noto Sans JP", sans-serif`; visible keyboard focus; responsive from 360px wide. No other pages or features.

### Stage 7 — STOP A: Cloudflare login (I do this)
Tell me to run in the terminal: `npx wrangler login`. Explain: a browser tab opens, I click **Allow**, then return to the terminal. Then tell me to run `npx wrangler whoami` and confirm my account name appears. Wait for "continue".

### Stage 8 — Run locally and verify
Start `npm run dev` in a background terminal. Open the printed local URL. Verify: the Setup Check page renders; `/api/health` returns `ok: true` and `bindings.ai: true`; `/api/diag/config` is reachable only because `.dev.vars` does not exist yet, so it should return 404 (diagnostics off) — confirm this guard works. Run `npm run typecheck` and `npm test`.

### Stage 9 — Embedding dimension check (BEFORE creating indexes)
Vectorize index dimensions cannot be changed later. Enable diagnostics for this check by temporarily using a local `.dev.vars` ONLY IF I have already created it; otherwise ask me to create a `.dev.vars` containing just `ENABLE_DIAGNOSTICS=true` and `APP_ENV=development`. Implement `POST /api/diag/embed` (section 7) and call it. The output must show `dims`. If `dims` is not exactly 1024, STOP and tell me, do not create the indexes. Also print the three cross-language similarity scores and explain them simply.

### Stage 10 — Create D1 and Vectorize, finalise config, migrate
10.1 Run `npx wrangler d1 create carethesis-db`. Copy the `database_id` it prints into `wrangler.jsonc` (Appendix A, final form). If Wrangler offers to add the binding automatically, answer no and edit the file yourself.
10.2 Run `npx wrangler vectorize create carethesis-kb --dimensions=1024 --metric=cosine` and `npx wrangler vectorize create carethesis-cache --dimensions=1024 --metric=cosine`. Add both bindings to `wrangler.jsonc` exactly as in Appendix A. Check the current docs on whether AI/Vectorize bindings must be marked remote (`"remote": true`) for local development with the Vite plugin; apply what the docs say and tell me what you chose.
10.3 Create `migrations/0001_init.sql` (Appendix F). Run `npm run db:migrate:local`, then `npm run db:migrate:remote` (it will ask me to confirm: tell me to answer Y).
10.4 Run `npx wrangler types` again, then `npm run typecheck`.
10.5 Verify in simple words: `npx wrangler d1 execute carethesis-db --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"` lists every table from Appendix F.

### Stage 11 — STOP B: my keys (I do this, you never see them)
Tell me, in numbered steps: (1) copy `.dev.vars.example` to `.dev.vars` in the Antigravity file explorer (right-click, Copy, Paste, rename); (2) paste my Groq DEV key after `GROQ_API_KEY=`, my Hugging Face token after `HF_TOKEN=`, and a random string after `ADMIN_TOKEN=` (generate it in the terminal with `openssl rand -hex 24`); (3) no quotes, no spaces; save; (4) run `npm run audio:make` to create the test audio. Also remind me that `.dev.vars` is git-ignored. Wait for "continue". After that, verify presence only (booleans) via `/api/health`.

### Stage 12 — Groq models and limits
12.1 Create `scripts/list-groq-models.ts`: calls `GET https://api.groq.com/openai/v1/models` with the key from the environment, prints all model IDs sorted, marks my four defaults (main, judge, whisper, plus any `whisper-*`), and exits with code 1 if a default is missing. Run it.
12.2 If a default model is missing or retired: propose replacements chosen by these rules (open-weight, preferably production tier, judge family different from main family, good multilingual ability), explain your choice simply, and ask me to confirm before changing `wrangler.jsonc` vars.
12.3 Read https://console.groq.com/docs/rate-limits and write `docs/LIMITS.md` with the free-tier limits for MY chosen models (requests/min, requests/day, tokens/min, tokens/day, Whisper audio seconds), plus these Cloudflare numbers (re-verify against the docs and flag any difference): Workers free = 100,000 requests/day, 10 ms CPU per request (time waiting on network does not count), 128 MB memory, 50 external subrequests per request; Workers AI free = 10,000 neurons/day (Whisper-large-v3-turbo about 46.6 neurons per audio minute, bge-m3 about 1,075 neurons per million tokens); Vectorize free = 5 million stored dimensions and 30 million queried dimensions per month; D1 free = 5 GB storage, 5 million rows read/day, 100,000 rows written/day; Hugging Face = small free monthly credits (backup only). End the file with a "What this means for us" paragraph in simple words.
12.4 Write `docs/MODELS.md`: which model plays which role, any parameter quirks you discovered (for example reasoning settings for gpt-oss), and why the judge differs from the writer.

### Stage 13 — Full smoke test
Implement every route in section 7 and `scripts/smoke.ts`. With `npm run dev` running, run `npm run smoke`. Every check must print PASS, FAIL or WARN with a one-line simple explanation. The script exits non-zero if any check FAILS. Fix failures at the root cause. Save the final printed table to `docs/SETUP_LOG.md` together with versions (node, npm, wrangler, vite, react, hono) and the date. Also record in `docs/LIMITS.md` the measured Vectorize "time until a new vector is searchable" and the measured latency of each service.

### Stage 14 — First deploy and live check
14.1 Run `npm run build`, then `npm run deploy`. If Wrangler asks me to register a `workers.dev` subdomain, STOP and tell me: choose a short lowercase name, press Enter. The live URL will look like `https://carethesis.<subdomain>.workers.dev`.
14.2 Open the live URL. Verify: Setup Check page loads; `/api/health` works; `bindings` are all true; `secrets` are all false for now; `/api/diag/config` returns 404 (diagnostics are OFF in production); the response headers contain `X-Content-Type-Options: nosniff`.
14.3 STOP C: tell me to set production secrets by running, ONE AT A TIME in the terminal, each followed by pasting the value and pressing Enter: `npx wrangler secret put GROQ_API_KEY` (use my PROD Groq key, not the dev key), `npx wrangler secret put HF_TOKEN`, `npx wrangler secret put ADMIN_TOKEN` (the SAME string as in `.dev.vars` is fine). If Wrangler asks to create the Worker first, answer yes. Wait for "continue". Re-check `/api/health` on the live URL: all `secrets` must be true.

### Stage 15 — Final scan, commit, report
15.1 Secret scan. Run: `git grep -nIE "gsk_[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{20,}" -- . ":!*.md"` and also search `.md` files; it must find NOTHING. Run `git check-ignore -v .dev.vars` (must show it is ignored) and `git status --short` (must NOT list `.dev.vars`, `.wrangler/`, `node_modules/` or `dist/`).
15.2 Commit with clear messages (one per logical group): `feat: shared constants and tests`, `feat: worker skeleton and diagnostics`, `feat: react shell`, `chore: d1 migrations and vectorize bindings`, `docs: limits models setup log`. Do not push.
15.3 Print the ACCEPTANCE CHECKLIST (section 8) with PASS/FAIL for each item and the final report (section 9).

## 5. OUT OF SCOPE FOR PART 1 (do not build)
The question-answering pipeline, cache read/write logic, judge logic, OCR, PDF viewer, highlights, voice recording UI, language switching UI, dashboard, info pages, rate limiting, knowledge-base ingestion, user-supplied key UI. Those are Part 2. Tests of behaviour are Part 3. Part 1 only proves the foundation and that every outside service answers.

## 6. FILE-BY-FILE REFERENCE
(See the appendices at the end. Create the files exactly as written; fix only syntax errors.)

## 7. DIAGNOSTIC ROUTES AND SMOKE TEST SPEC
All routes below live in `worker/routes/diag.ts`, return JSON `{ ok: boolean, ... }`, never include secrets, and are guarded as described in Stage 5. They are for local development only.
1. `GET /api/diag/config` → booleans for: `AI`, `DB`, `VECTORIZE_KB`, `VECTORIZE_CACHE` bindings; `GROQ_API_KEY`, `HF_TOKEN`, `ADMIN_TOKEN` present; and the model IDs from `vars`.
2. `POST /api/diag/embed` body `{}` → embeds these 3 texts with bge-m3: A `"When will I get my refund?"`, B `"¿Cuándo recibiré mi reembolso?"`, C `"What is the capital of France?"`. Returns `dims`, `count`, `sim_A_B`, `sim_A_C`. PASS if `dims === 1024` and `sim_A_B > sim_A_C + 0.15`.
3. `POST /api/diag/vectorize` → upserts 2 vectors (ids `diag-1`, `diag-2`; made by embedding two short texts) into `VECTORIZE_CACHE` using namespace `diag`; polls `query` (topK 2, same namespace) once per second up to 30 s until `diag-1` is returned as the top match for its own vector; records `secondsUntilVisible`; then deletes both ids (`deleteByIds`). PASS if found within 30 s and the cleanup succeeded. The result must show the measured delay.
4. `POST /api/diag/d1` → inserts a row into `diag_ping`, reads it back, deletes it. PASS if the same id returns and 0 rows remain.
5. `POST /api/diag/groq-chat` body `{ "role": "main" | "judge" }` → asks the chosen Groq model: `Reply with exactly the single word: OK`. PASS if the trimmed reply contains `OK` (case-insensitive). Return latency and the `x-ratelimit-*` headers.
6. `POST /api/diag/judge-json` → asks the judge model to answer ONLY with JSON `{"verdict":"same"|"different"}` for two question pairs: (same) `"What is a normal blood sugar level?"` / `"What should my blood sugar be?"` and (different) `"What is the paracetamol dose for adults?"` / `"What is the paracetamol dose for children?"`. FAIL if either reply is not valid JSON with a valid verdict. WARN (not fail) if a verdict is not the expected one; print both verdicts.
7. `POST /api/diag/stt-groq` (multipart: `file` = `scripts/fixtures/hello-en.wav`, `lang` = `en`) → Groq Whisper transcription. PASS if the text is non-empty and contains the word `fever` or `head` (case-insensitive).
8. `POST /api/diag/stt-cf` (same input) → Workers AI Whisper. Same pass rule.
9. `POST /api/diag/hf-chat` → asks the Hugging Face backup model: `Reply with exactly the single word: OK`. PASS rule as in 5. If Hugging Face returns an authorisation or credit error, mark WARN with a simple explanation (backup is best-effort), not FAIL.
`scripts/smoke.ts`: base URL from env `SMOKE_BASE_URL` (default `http://localhost:5173`; use the port Vite printed). Runs checks 1–9 in order, prints a table (check, result, ms, note), supports `--skip=hf,stt` style flags, and exits 1 if any FAIL. `scripts/make-test-audio.sh` is in Appendix K.

## 8. ACCEPTANCE CHECKLIST (print with PASS/FAIL)
1. `npm run typecheck` passes. 2. `npm test` passes. 3. `npm run smoke` has no FAIL. 4. `/api/health` locally shows ai/db/kb/cache = true. 5. D1 has all tables from Appendix F (remote). 6. Both Vectorize indexes exist with 1024 dimensions and cosine metric (`npx wrangler vectorize get <name>`). 7. Live site loads on the `workers.dev` URL. 8. Live `/api/health` shows all bindings and all 3 secrets = true. 9. Live `/api/diag/config` returns 404. 10. `git grep` secret scan is empty; `.dev.vars` is ignored. 11. `docs/PRODUCT_SPEC.md`, `docs/LIMITS.md`, `docs/MODELS.md`, `docs/SETUP_LOG.md`, `AGENTS.md` exist. 12. No file contains user-text logging (`console.log` grep shows nothing that prints request data).

## 9. FINAL REPORT FORMAT
(1) What now exists, in simple words. (2) The live URL. (3) The measured numbers (embedding dims, Vectorize delay, latency per service). (4) Anything that WARNed and what it means. (5) The three things I should know before Part 2. (6) Exactly what I should type to start Part 2 ("continue to Part 2").

---------------------------------------------------------------
## APPENDICES (exact file contents)

### Appendix A — wrangler.jsonc (final form; Stage 3 omits d1_databases and vectorize)
```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "carethesis",
  "main": "./worker/index.ts",
  "compatibility_date": "2026-12-03",
  "compatibility_flags": ["nodejs_compat"],
  "observability": { "enabled": false },
  "assets": {
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "ai": { "binding": "AI" },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "carethesis-db",
      "database_id": "REPLACE_WITH_ID_FROM_STAGE_10",
      "migrations_dir": "migrations"
    }
  ],
  "vectorize": [
    { "binding": "VECTORIZE_KB", "index_name": "carethesis-kb" },
    { "binding": "VECTORIZE_CACHE", "index_name": "carethesis-cache" }
  ],
  "vars": {
    "APP_ENV": "production",
    "GROQ_MAIN_MODEL": "llama-3.3-70b-versatile",
    "GROQ_JUDGE_MODEL": "openai/gpt-oss-20b",
    "GROQ_WHISPER_MODEL": "whisper-large-v3-turbo",
    "HF_BACKUP_MODEL": "openai/gpt-oss-120b:fastest",
    "CF_WHISPER_MODEL": "@cf/openai/whisper-large-v3-turbo",
    "EMBEDDING_MODEL": "@cf/baai/bge-m3"
  }
}
```

### Appendix B — .gitignore and .antigravityignore
.gitignore:
```
node_modules/
dist/
.wrangler/
.dev.vars
.dev.vars.*
!.dev.vars.example
.env
.env.*
*.log
.DS_Store
scripts/fixtures/*.wav
scripts/fixtures/*.aiff
worker-configuration.d.ts.bak
```
.antigravityignore:
```
.dev.vars
.dev.vars.*
.env
.env.*
node_modules/
.wrangler/
dist/
```

### Appendix C — .dev.vars.example
```
# Copy this file to .dev.vars (same folder) and fill the values.
# NEVER commit .dev.vars. No quotes, no spaces around "=".
APP_ENV=development
ENABLE_DIAGNOSTICS=true
GROQ_API_KEY=
HF_TOKEN=
ADMIN_TOKEN=
```

### Appendix D — public/_headers
```
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: microphone=(self), camera=(), geolocation=()
```

### Appendix E — vitest.config.ts
A standalone config (do NOT reuse vite.config.ts, because it loads the Cloudflare plugin): `defineConfig({ test: { environment: "node", include: ["shared/**/*.test.ts", "worker/**/*.test.ts"] } })`.

### Appendix F — migrations/0001_init.sql
```sql
-- Carethesis initial schema. PRIVACY: no table stores user questions asked in Report mode,
-- answers shown to users, audio, or file content. cache_entries holds only general,
-- scrubbed questions with green (fully supported) answers.

CREATE TABLE IF NOT EXISTS cache_entries (
  id TEXT PRIMARY KEY,                 -- uuid; same id as the vector in Vectorize
  lang TEXT NOT NULL,                  -- reply language: en|hi|es|bn|zh|ja
  question TEXT NOT NULL,              -- general question only (PII-scrubbed)
  answer TEXT NOT NULL,                -- answer WITHOUT the doctor line (added at render time)
  sources_json TEXT NOT NULL,          -- JSON array of {id,title,url,excerpt}
  writer_model TEXT NOT NULL,
  judge_model TEXT NOT NULL,
  groundedness TEXT NOT NULL DEFAULT 'full',
  created_at INTEGER NOT NULL,         -- unix seconds
  expires_at INTEGER NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 0,
  last_hit_at INTEGER,
  audit_status TEXT NOT NULL DEFAULT 'unaudited',  -- unaudited|pass|fail
  audit_at INTEGER,
  flagged INTEGER NOT NULL DEFAULT 0   -- 1 = never serve
);
CREATE INDEX IF NOT EXISTS idx_cache_lang ON cache_entries(lang);
CREATE INDEX IF NOT EXISTS idx_cache_expires ON cache_entries(expires_at);
CREATE INDEX IF NOT EXISTS idx_cache_audit ON cache_entries(audit_status);

CREATE TABLE IF NOT EXISTS request_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  lane TEXT NOT NULL,                  -- quick|report
  reply_lang TEXT NOT NULL,
  outcome TEXT NOT NULL,               -- cache_hit|fresh|offtopic|emergency|error
  label TEXT,                          -- green|blue|orange|red
  similarity REAL,
  latency_ms INTEGER,
  writer_model TEXT,
  judge_model TEXT,
  judge_status TEXT,                   -- ok|skipped|failed
  used_user_key INTEGER NOT NULL DEFAULT 0,
  fallback_used INTEGER NOT NULL DEFAULT 0,
  est_saved_tokens INTEGER,
  run_id TEXT                          -- set only for benchmark runs
);
CREATE INDEX IF NOT EXISTS idx_log_ts ON request_log(ts);
CREATE INDEX IF NOT EXISTS idx_log_run ON request_log(run_id);

CREATE TABLE IF NOT EXISTS audit_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cache_entry_id TEXT NOT NULL,
  ts INTEGER NOT NULL,
  verdict TEXT NOT NULL,               -- same|different|unclear
  order_swapped INTEGER NOT NULL DEFAULT 0,
  judge_model TEXT NOT NULL,
  fresh_answer_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_entry ON audit_results(cache_entry_id);

CREATE TABLE IF NOT EXISTS eval_pairs (  -- the "test the tester" set
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lang TEXT NOT NULL,
  text_a TEXT NOT NULL,
  text_b TEXT NOT NULL,
  expected TEXT NOT NULL,              -- same|different
  kind TEXT NOT NULL,                  -- paraphrase|trap
  notes TEXT
);

CREATE TABLE IF NOT EXISTS eval_runs (
  id TEXT PRIMARY KEY,
  ts INTEGER NOT NULL,
  judge_model TEXT NOT NULL,
  lang TEXT,
  pair_count INTEGER NOT NULL,
  catch_rate REAL,                     -- traps flagged / traps
  false_alarm_rate REAL,               -- paraphrases wrongly flagged / paraphrases
  agreement REAL,
  kappa REAL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS human_labels (  -- my own grading of real cache hits
  cache_entry_id TEXT PRIMARY KEY,
  label TEXT NOT NULL,                 -- ok|bad
  ts INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS benchmark_runs (
  id TEXT PRIMARY KEY,
  ts INTEGER NOT NULL,
  kind TEXT NOT NULL,                  -- threshold_sweep|hundred_questions
  threshold REAL,
  total INTEGER NOT NULL,
  hits INTEGER NOT NULL,
  wrong_hits INTEGER NOT NULL,
  avg_cache_ms REAL,
  avg_fresh_ms REAL,
  est_saved_tokens INTEGER,
  details_json TEXT
);

CREATE TABLE IF NOT EXISTS usage_daily (  -- fair-use counter; visitor_hash = SHA-256(IP + daily salt), never the raw IP
  day TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  questions INTEGER NOT NULL DEFAULT 0,
  voice_seconds INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, visitor_hash)
);

CREATE TABLE IF NOT EXISTS diag_ping (  -- used only by the setup smoke test
  id TEXT PRIMARY KEY,
  ts INTEGER NOT NULL
);
```

### Appendix G — shared/constants.ts
```ts
// Single source of truth shared by the React app and the Worker.
// NOTE: safety strings below need a native-speaker review before a public launch.

export const APP_NAME = "Carethesis";
export const APP_TAGLINE = "Plain-language health information, checked against sources.";
export const NOT_MEDICAL_ADVICE = "Educational demo. Not medical advice. Not for emergencies.";

export const LANGUAGES = [
  { code: "en", english: "English", native: "English", whisper: "en", tesseract: "eng", llmName: "English", lengthMode: "words" },
  { code: "hi", english: "Hindi", native: "हिन्दी", whisper: "hi", tesseract: "hin", llmName: "Hindi (Devanagari script)", lengthMode: "words" },
  { code: "es", english: "Spanish", native: "Español", whisper: "es", tesseract: "spa", llmName: "Spanish", lengthMode: "words" },
  { code: "bn", english: "Bengali", native: "বাংলা", whisper: "bn", tesseract: "ben", llmName: "Bengali (Bangla script)", lengthMode: "words" },
  { code: "zh", english: "Mandarin Chinese", native: "中文（简体）", whisper: "zh", tesseract: "chi_sim", llmName: "Simplified Chinese (Mandarin)", lengthMode: "chars" },
  { code: "ja", english: "Japanese", native: "日本語", whisper: "ja", tesseract: "jpn", llmName: "Japanese", lengthMode: "chars" },
] as const;
export type LangCode = (typeof LANGUAGES)[number]["code"];
export const DEFAULT_LANG: LangCode = "en";

// Four answer labels. Text colour (color) on soft background (soft) must keep contrast >= 4.5.
export const LABELS = {
  green:  { id: "green",  title: "Completely sure",   meaning: "Fully supported by the trusted sources shown.",                                  color: "#1E7B3A", soft: "#E6F4EA", highlight: "rgba(30,123,58,0.35)", icon: "check" },
  blue:   { id: "blue",   title: "Partly sure",       meaning: "Only partly supported, general information only, or the file text was unclear.", color: "#1A5FB4", soft: "#E8F0FE", highlight: "rgba(26,95,180,0.30)", icon: "info" },
  orange: { id: "orange", title: "Not sure",          meaning: "We could not find good support. Please visit a doctor.",                         color: "#A34D00", soft: "#FFF1E0", highlight: null,                   icon: "alert" },
  red:    { id: "red",    title: "Possible emergency", meaning: "Get urgent medical help now.",                                                   color: "#B3261E", soft: "#FDE8E8", highlight: null,                   icon: "siren" },
} as const;
export type LabelId = keyof typeof LABELS;

export const ORIGIN_LABELS = {
  cache: "Checked against sources",
  fresh: "Freshly generated based on the sources provided",
} as const;
export const CACHE_TOOLTIP = "This answer was checked automatically by AI against trusted sources. It was not reviewed by a doctor.";
export const SUPPORT_CHIPS = { full: "Fully supports", partial: "Partly supports" } as const;

// Privacy text. PRIVACY_MAIN is approved. The other two are proposed: confirm with the owner.
export const PRIVACY_MAIN =
  "We don't store your files, voice, or personal questions. Common general questions and their answers may be kept without any name or account, to make replies faster.";
export const PRIVACY_FILE_LINE =
  "Your file is read on your own device. Only the short passages needed to answer your question are sent for processing.";
export const PRIVACY_PROVIDER_LINE =
  "Your question is processed by an open-weight AI model hosted by Groq. Zero Data Retention is switched on, so Groq is asked not to keep it."; // keep only while ZDR is ON

export const DOCTOR_LINE: Record<LangCode, string> = {
  en: "This is general information, not medical advice. Please consult a doctor about your situation.",
  hi: "यह सामान्य जानकारी है, चिकित्सा सलाह नहीं। अपनी स्थिति के लिए कृपया किसी डॉक्टर से मिलें।",
  es: "Esta es información general, no consejo médico. Consulte a un médico sobre su situación.",
  bn: "এটি সাধারণ তথ্য, চিকিৎসা পরামর্শ নয়। আপনার অবস্থার জন্য অনুগ্রহ করে একজন ডাক্তারের সঙ্গে কথা বলুন।",
  zh: "以上仅为一般性信息，不构成医疗建议。请就您的具体情况咨询医生。",
  ja: "これは一般的な情報であり、医療上のアドバイスではありません。ご自身の状況については医師にご相談ください。",
};
export const EMERGENCY_MESSAGE: Record<LangCode, string> = {
  en: "This could be an emergency. Get urgent medical help now. Call your local emergency number (112 in India).",
  hi: "यह आपातकाल हो सकता है। तुरंत चिकित्सा सहायता लें। अपने स्थानीय आपातकालीन नंबर पर कॉल करें (भारत में 112)।",
  es: "Esto podría ser una emergencia. Busque atención médica urgente ahora. Llame a su número local de emergencias (112 en India).",
  bn: "এটি জরুরি অবস্থা হতে পারে। এখনই জরুরি চিকিৎসা সহায়তা নিন। আপনার স্থানীয় জরুরি নম্বরে ফোন করুন (ভারতে 112)।",
  zh: "这可能是紧急情况。请立即寻求紧急医疗救助，并拨打当地紧急电话（印度为112）。",
  ja: "緊急事態の可能性があります。今すぐ緊急の医療支援を受け、お住まいの地域の緊急電話番号に連絡してください（インドでは112）。",
};

// Quick Ask (no upload) limits. Report mode (upload) has NO limit.
export const QUICK_ASK_MAX_WORDS = 100;
export const QUICK_ASK_MAX_CHARS_CJK = 200; // used for zh and ja

// Retrieval and cache tuning (values are starting points; Part 3 tunes the threshold with a sweep).
export const EMBEDDING_DIMS = 1024;
export const CACHE_THRESHOLD_DEFAULT = 0.88;
export const CACHE_THRESHOLD_SWEEP = { min: 0.7, max: 0.98, step: 0.02 };
export const CACHE_TOPK = 3;
export const KB_TOPK = 5;
export const CACHE_TTL_DAYS = 30;
export const CACHE_MAX_ENTRIES = 1500;
export const KB_MAX_CHUNKS = 800;

// Fair-use caps per visitor per day (protect the free quotas).
export const DAILY_QUESTIONS_PER_VISITOR = 40;
export const DAILY_VOICE_SECONDS_PER_VISITOR = 600;
```

### Appendix H — shared/types.ts
```ts
import type { LangCode, LabelId } from "./constants";

export type Lane = "quick" | "report";
export type Origin = "cache" | "fresh";
export type Support = "full" | "partial" | "none";

export interface Box { x: number; y: number; w: number; h: number } // pixels on the rendered page image
export interface PassageRef { id: string; text: string; page?: number; boxes?: Box[] } // sent from the browser in Report mode
export interface SourceRef { id: string; title: string; url?: string; excerpt: string; support: Support; page?: number; boxes?: Box[] }

// The user's own key travels in headers (X-User-Llm-Provider, X-User-Llm-Key), never in the JSON body.
export interface AskRequest { question: string; lang: LangCode; lane: Lane; passages?: PassageRef[] }
export interface AskResponse {
  ok: boolean;
  answer: string;                 // already includes the doctor line (or the emergency text)
  label: LabelId;
  origin: Origin | null;          // null for emergency/refusal
  similarity?: number;            // only on cache hits
  sources: SourceRef[];
  notices: string[];              // plain-language notes, e.g. "Couldn't be double-checked right now"
  judge: "ok" | "skipped" | "failed";
  usedUserKey: boolean;
  usedBackupModel: boolean;
  latencyMs: number;
}
export interface HealthResponse {
  ok: boolean; app: string; env: string; time: string;
  bindings: { ai: boolean; db: boolean; kb: boolean; cache: boolean };
  secrets: { groq: boolean; hf: boolean; admin: boolean };
}
```

### Appendix I — AGENTS.md (loaded by Antigravity on every prompt; keep it short)
```
# Carethesis — rules for AI agents working in this repo
Read docs/PRODUCT_SPEC.md before any feature work. Explain every step to the owner in simple words (what, why, how).
## Non-negotiable
- Free only: Cloudflare (Workers, Workers AI, Vectorize, D1, static assets), Groq, Hugging Face Inference Providers, GitHub. No paid services, no cards.
- Open-weight models only. Judge model family must differ from the writer model family.
- Privacy: never log or store user questions/answers/audio/file text/keys. request_log has metrics only. Observability stays off. No console.log of request data.
- Secrets only in .dev.vars (local) and Cloudflare secrets (prod). Never read or print them; report presence as true/false only.
- Safety: the product never diagnoses; never names medicines or doses when not fully supported; the doctor line is appended by code; red-flag check runs before cache and LLM.
- Sources of truth: shared/constants.ts (labels, languages, texts, limits). Change text there, never duplicate it.
## Stack and commands
Vite + React + TypeScript (src/), Hono Worker (worker/), shared code (shared/), D1 migrations (migrations/), scripts (scripts/).
npm run dev | typecheck | test | smoke | build | deploy | types | db:migrate:local | db:migrate:remote
Run `npx wrangler types` after any wrangler.jsonc change.
## Style
TypeScript strict, no any, small files, comments explain WHY in simple English. Update docs/ when behaviour changes. Commit small, with clear messages. If docs and this file disagree, follow current official docs and tell the owner.
```

### Appendix J — docs/PRODUCT_SPEC.md (create with exactly this content)
```markdown
# Carethesis — product spec (source of truth for Parts 1–3)

## 1. What it is
A free, open-weight, privacy-minded web app giving plain-language health information in the user's chosen language, with sources, colour-coded confidence, a semantic cache and an LLM judge. Educational demo: never diagnoses, always points to a doctor.

## 2. Two modes
- Quick Ask (no upload): typed or spoken question. Answer max 100 words (max 200 characters for Chinese and Japanese). General lane. Cacheable.
- Report mode (upload): image or PDF (scanned or text). The file is read ON THE USER'S DEVICE (OCR and PDF reading in the browser). No length limit. Every answer is generated fresh and is NEVER saved to the shared cache, even for a general question asked while a file is attached.

## 3. Server-side question journey
1. Safety check first: rule-based red-flag detection in all 6 languages (chest pain, trouble breathing, heavy bleeding, stroke signs, suicidal thoughts, severe allergic reaction, loss of consciousness, poisoning). Match → RED emergency message immediately; no cache, no LLM.
2. Scope check: non-health question → polite refusal, not cached.
3. Lane: file attached → Report rules. No file → personal-marker check (first-person words, report words, phone/email patterns, many digits, per language). Personal-looking → Report rules. Otherwise general lane.
4. General lane: embed the question (bge-m3) → search the cache index in the namespace of the reply language → if score >= threshold and the entry is not expired or flagged → HIT, return the saved answer, origin "cache".
5. Miss or Report mode: retrieve passages (general lane: shared knowledge index; Report mode: passages sent by the browser plus shared-knowledge background). The main LLM (Groq; Hugging Face backup; or the user's own key for the main LLM only) writes the answer in the chosen language using ONLY those passages and cites passage ids.
6. Judge (a different Groq model) checks every claim against the passages and rates each cited passage full / partial / none, plus overall groundedness.
7. Label: green = all key claims fully supported; blue = partly supported, general information only, unclear file text, or the judge could not run; orange = not enough support, "please visit a doctor"; red = emergency.
8. Save to cache ONLY if: general lane + green + personal-info scrub passed. Never cache blue, orange, red, or anything from Report mode.
9. The doctor line (in the reply language) is appended by code to every non-red answer. Quick Ask length is enforced in code (ask the model to shorten once; otherwise cut at a sentence end).
10. Log metrics only: no question text, answer text, audio or file content.
When unsure, the bot gives general information only. It never guesses a disease, medicine or dose.

## 4. Labels and origin
- Colours: green "Completely sure", blue "Partly sure", orange "Not sure", red "Possible emergency" (see shared/constants.ts). Every label also has an icon and text; colour is never the only signal.
- Origin tag: cache hit → "Checked against sources" (tooltip: checked automatically by AI, not reviewed by a doctor). Fresh → "Freshly generated based on the sources provided".
- Report-mode sources show the WHOLE file with the source passage HIGHLIGHTED (highlighting only, no underline): green highlight for fully supporting passages, blue for partly supporting ones, each with a text chip. Orange and red answers show no highlight. Works on photos, scanned PDFs and text PDFs: OCR word boxes (or PDF text positions) are drawn as a transparent layer over the rendered page. Tilted photos: auto-straighten before OCR and show a "photograph it flat" tip.

## 5. Judge
Job 1 (live): groundedness check on every fresh answer (verify once, reuse many times).
Job 2 (audit): sample past cache hits, regenerate fresh answers, judge compares both with shuffled order. Fail → flag entry, never serve.
Trust measurement: "test the tester" set of paraphrase pairs and look-alike trap pairs (e.g. adults vs children dose) → catch rate, false-alarm rate; human grading of ~30 real cache hits → agreement and Cohen's kappa; wrong-hit rate before and after the audit; all per language. Report the number of pairs used (small samples are rough).
Judge unavailable → answer shown blue with "couldn't be double-checked right now", not cached.

## 6. Languages
English (default), Hindi, Spanish, Bengali, Mandarin Chinese (Simplified), Japanese. Users may ask in any language; the reply language is chosen in a dropdown beside the prompt box, next to the upload and mic buttons. Multilingual embeddings match meaning across languages; cache entries are tagged by reply language. OCR language = the document language (separate choice at upload; load only that language pack). Chinese and Japanese use character limits.

## 7. Voice
Microphone → Groq Whisper (primary) → Workers AI Whisper (backup). The transcript is shown for the user to check and edit before sending. Free quotas are limited; show a friendly message when exhausted.

## 8. Own API key (optional)
User may paste their own Groq or Hugging Face key for the MAIN LLM only (approved open-weight models only). The key lives in that browser tab (sessionStorage), travels in headers over HTTPS, is used for that request only, and is never stored or logged. The judge and the backup always use the project's keys. The UI explains that the key passes through our server.

## 9. Privacy text
"We don't store your files, voice, or personal questions. Common general questions and their answers may be kept without any name or account, to make replies faster." Plus the two proposed lines in shared/constants.ts. A fair-use counter stores only a hashed visitor id per day.

## 10. Info layer (users must see everything planned for them)
1. First-visit welcome card (short, dismissible, reopen with a "?" button): legend and privacy sentence.
2. Always-visible small legend (4 colours + Checked vs Fresh).
3. "How Carethesis works" page: colours and labels, highlight meanings, privacy, the 100-word Quick Ask limit (no limit for uploaded-file answers), languages, voice, OCR limits, own-key option, free-tier slowdowns, "educational demo, not medical advice".
4. Contextual notes: at upload ("your file stays on your device"), key box ("your key stays in this tab"), mic ("check the transcript"), dashboard ("numbers come from test questions").

## 11. Dashboard
Cache hit rate (Quick Ask only), wrong-hit rate (audited hits judged different), average latency cache vs fresh, estimated tokens saved (labelled "estimated"), judge catch rate / false-alarm rate / kappa (per language), threshold sweep chart, flagged entries. Public visitors see stored benchmark results; a small capped live test is allowed; the full 100-question run and audits need the admin token.

## 12. Free-tier behaviour
Main LLM fails → Hugging Face backup → friendly error. Voice: Groq → Workers AI. Daily fair-use cap per visitor. Vectorize holds about 4,800 vectors in total on the free plan; stay under CACHE_MAX_ENTRIES and KB_MAX_CHUNKS. New vectors may need seconds to become searchable; the test runner waits between paired questions.

## 13. Build plan
Part 1 setup (this). Part 2 core logic and frontend. Part 3 tests and checks.
```

### Appendix K — scripts/make-test-audio.sh
```bash
#!/usr/bin/env bash
# Makes a short English test recording with the Mac's built-in voice (no downloads needed).
set -euo pipefail
mkdir -p scripts/fixtures
say -o scripts/fixtures/hello-en.aiff "Hello. My head hurts and I have a mild fever since yesterday."
afconvert -f WAVE -d LEI16@16000 -c 1 scripts/fixtures/hello-en.aiff scripts/fixtures/hello-en.wav
rm scripts/fixtures/hello-en.aiff
echo "Created scripts/fixtures/hello-en.wav"
```

END OF PART 1 PROMPT. Start with Stage 1 now.
