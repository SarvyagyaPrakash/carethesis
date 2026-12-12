# Carethesis Privacy Architecture

Carethesis is designed so your personal health questions, chats, and uploaded lab reports stay on your device.

## Where Data Lives

| Data Type | Browser (Your Device) | Cloudflare Server (`D1` / `Vectorize`) | AI Providers (Groq / HF / CF AI) |
| :--- | :--- | :--- | :--- |
| Chat messages & titles | **IndexedDB** (`carethesis` DB) | Never stored | Processed transiently per request |
| Uploaded PDFs / photos & OCR text | **IndexedDB** (only on device; capped at 200 MB) | Never stored | `/api/read-page` in Enhanced mode only; pass-through |
| Passage vectors | **IndexedDB** (`Float32Array`) | Never stored | Embedded via `@cf/baai/bge-m3` |
| Temporary chat | In-memory only (nothing written to IndexedDB) | Never stored | Transient per request |
| Own API keys & Admin token | **`sessionStorage` only** (`carethesis.userKey`, `carethesis.adminToken`) | Never logged or stored | Sent via request header only when provided |
| UI preferences | **`localStorage` whitelist only** (`carethesis.welcomeSeen`, `carethesis.lang`) + IndexedDB settings | Never stored | Not sent |
| General public Q&A semantic cache | — | Stored in **D1 + Vectorize** *only* when non-personal, single-turn, cache-enabled language, and green-verified | — |
| Usage & performance metrics | — | `request_log` & `usage_daily` (counts, latency, label, hashed visitor bucket — no prompt/answer text) | — |

## Enhanced vs. Private Report Reading

- **Text-based PDFs:** Text is extracted locally in your browser with `pdf.js` and never sent to a vision model.
- **Scanned images (Private mode):** Runs `Tesseract.js` completely on-device inside a Web Worker; no page pixels leave your browser.
- **Scanned images (Enhanced mode, opt-in):** Sends one resized page image at a time through `/api/read-page` to Groq Vision (fallback Cloudflare Workers AI) and returns structured lines immediately without logging or storing the image.

## Controls Available to Users

- **Temporary chat:** Switch on in the sidebar to keep a session strictly in RAM with zero IndexedDB writes.
- **Retention:** Choose Forever, 90 days, or 30 days in Settings; expired chats are purged automatically at startup.
- **Export / Wipe:** Export non-image chat JSON or delete all IndexedDB device data at any time from Settings.
- **Server observability:** Disabled (`observability.enabled = false` in `wrangler.jsonc`); no raw request bodies or API keys are ever written to logs.
