# Security Policy & Threat Model

## Reporting a Vulnerability

If you discover a security or privacy issue in Carethesis, please open a private security advisory on the repository or contact the maintainer directly rather than posting exploit details publicly.

## Architecture & Threat Model

Carethesis is designed to run on `$0/month` free tiers without storing sensitive personal health data on the server:

1. **Free-Tier Quota Abuse:**
   - **Control:** Daily fair-use limits (`40` questions, `600` voice seconds, `30` scanned pages per day) tracked in D1 `usage_daily` using a rotating daily `HMAC-SHA-256` of the visitor IP (`ADMIN_TOKEN` salt); raw IPs are never stored.
   - **Admin brute-force protection:** `/api/admin/*` locks out after `10` failed attempts per visitor per day (`HTTP 429`, `migrations/0005_admin.sql`).

2. **Prompt Injection in Uploaded Files & User Questions:**
   - **Control:** Untrusted text and image data are strictly separated from system instructions, `<think>` blocks are stripped, and a deterministic number-grounding guard verifies numbers in fresh answers appear in retrieved passages.

3. **Cross-Origin & Content-Injection Defenses:**
   - **Control:** `POST /api/*` rejects cross-origin browser requests (`HTTP 403` when `Origin` host mismatches).
   - **Control:** API responses enforce `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `Cache-Control: no-store`, and `X-Content-Type-Options: nosniff`.
   - **Control:** Static pages serve `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy: microphone=(self), camera=(), geolocation=()`, and self-hosted Tesseract worker/core files in `/tesseract/`.

4. **Shared Devices & Local Storage:**
   - **Accepted Risk:** Chats and uploaded lab reports persist in the browser's IndexedDB (`carethesis-device`) on that device only. Anyone with access to an unlocked browser profile on a shared device can view saved chats unless **Temporary chat** mode or **Settings → Delete all data** is used. Optional user API keys are kept only in `sessionStorage` for the active tab.

5. **Third-Party Providers & External Assets:**
   - **Data in Transit:** General questions, requested report passages, and (with user consent) single Enhanced-mode page images travel over HTTPS to Groq (`qwen/qwen3.8-27b`, `openai/gpt-oss-20b`, `whisper-large-v3-turbo`), Cloudflare Workers AI (`bge-m3`, `gemma-4-26b-a4b-it`, Whisper), or Hugging Face Inference Providers (`openai/gpt-oss-120b:fastest`). Worker `observability.enabled` is `false`.
   - **Tesseract Traineddata:** Private on-device OCR fetches language `.traineddata.gz` files (data only, not executable JS) from `https://cdn.jsdelivr.net`, permitted by `connect-src`.

## Dependency Audit (`npm audit --omit=dev --audit-level=high`)

- **Clean (`0` high/critical production vulnerabilities):** Upgraded `pdfjs-dist` to `^6.5.438`, removing the vulnerable PDF JS evaluation path (`GHSA-hq66-cqwq-w95j`) completely and passing `npm audit --omit=dev --audit-level=high` cleanly.
