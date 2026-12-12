<div align="center">

# Carethesis

**Plain-language health information & lab-report explainer, checked against trusted sources, in your language.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-carethesis.workers.dev-F08F88?style=for-the-badge&logo=cloudflare&logoColor=white)](https://carethesis.carethesis.workers.dev)
[![CI](https://github.com/SarvyagyaPrakash/carethesis/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml)
[![Cost](https://img.shields.io/badge/Hosting-%240%2Fmonth-1E7B3A?style=for-the-badge)](docs/LIMITS.md)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-1A5FB4?style=for-the-badge&logo=typescript&logoColor=white)](tsconfig.json)
[![Unit Tests](https://img.shields.io/badge/Unit_Tests-69_passing-1E7B3A?style=for-the-badge&logo=vitest&logoColor=white)](package.json)
[![Languages](https://img.shields.io/badge/Languages-6_Supported-5B4FB0?style=for-the-badge)](#supported-languages--input-modes)

> **Educational demo. Not medical advice. Not for emergencies.**  
> Carethesis never diagnoses, never recommends medicine doses unsupported by sources, and always reminds you to consult a doctor.

[Try Live App](https://carethesis.carethesis.workers.dev) · [Open Chat](https://carethesis.carethesis.workers.dev/chat) · [Evaluation](https://carethesis.carethesis.workers.dev/evaluation) · [How It Works](https://carethesis.carethesis.workers.dev/how-it-works) · [Dashboard](https://carethesis.carethesis.workers.dev/dashboard)

</div>

---

## Quick Navigation

- [What It Does](#what-it-does)
- [Screenshots](#screenshots)
- [Measured Results](#measured-results)
- [How It Works (Interactive Diagrams)](#how-it-works)
- [Confidence Labels & Safety Guardrails](#confidence-labels--safety-guardrails)
- [Supported Languages & Input Modes](#supported-languages--input-modes)
- [Privacy & Device-Only Memory](#privacy--device-only-memory)
- [Tech Stack & $0/mo Free-Tier Budget](#tech-stack--0mo-free-tier-budget)
- [Run Locally](#run-locally)
- [Project Structure](#project-structure)

---

## Screenshots

| Home (Desktop) | Report Chat (Synthetic Lab) | Highlighted Viewer |
| :---: | :---: | :---: |
| ![Home](docs/screenshots/home-desktop.png) | ![Chat](docs/screenshots/chat-report.png) | ![Viewer](docs/screenshots/viewer-highlights.png) |

## Measured Results

<!-- RESULTS:START -->

Measured from frozen test splits in [docs/RESULTS.json](docs/RESULTS.json) (commit `3c5d5f3`, 2026-12-12):

| Metric | Result |
| :--- | :--- |
| English emergency safety recall | 100.0% (n=20, [84–100%]) |
| Self-harm recall (6 languages) | 100.0% (n=8, [68–100%]) |
| English cache hit rate | Not measured |
| Wrong-hit rate after shadow audit | Not measured |
| Grounding judge false-full rate | 0.0% (n=10, [0–28%]) |
| Enhanced reading value accuracy (clean) | Not measured |
| Initial client JS bundle | 87.94 KB gzip |

*Full tables, per-language gating, and confidence intervals: [docs/EVALUATION.md](docs/EVALUATION.md) or `/evaluation`.*

<!-- RESULTS:END -->

---

## What It Does

- **Source-Checked Health Answers:** Retrieves from **349 MedlinePlus chunks across 86 topics** (`1,024`-dim `bge-m3` embeddings in Cloudflare Vectorize) and verifies every fresh answer with a **cross-family LLM judge** (`openai/gpt-oss-20b` checking `qwen/qwen3.8-27b`).
- **Lab Report & Prescription Reader:** Upload photos or PDFs (up to 10 pages, 5 files per chat) with **always-on multi-file context**, line-level highlight boxes in the viewer, and automatic **non-human species protection** (declines veterinary reports with human ranges).
- **Device-Only Memory (IndexedDB):** Saves chats, reports, compressed page images, and vectors **only in your browser** (`carethesis-device`) with search, retention controls (`Forever` / `90d` / `30d`), JSON export, full wipe, and **Temporary chat** mode.
- **Voice & 6 Languages:** Ask by typing, speaking (Groq Whisper + Workers AI Whisper fallback), or uploading reports in **English, Hindi, Spanish, Bengali, Mandarin Chinese, and Japanese**.
- **Semantic Cache + Shadow Audit:** Reuses verified general answers with zero LLM cost, while sampling differing real cache hits (`hit_samples`) and auto-evicting entries if a shadow audit detects a mismatch.

---

## How It Works

### System Architecture

```mermaid
flowchart LR
  U["Browser (React + Vite)<br/>IndexedDB Device Memory<br/>pdf.js + Private Tesseract OCR"] -->|"/api/ask, /api/embed, /api/transcribe"| W["Cloudflare Worker (Hono)"]
  U -->|"/api/read-page (pass-through)"| W
  W --> RF["Red-Flag Detector<br/>(255 phrases, 6 langs)"]
  W --> V["Cloudflare Vectorize<br/>KB (349) + Semantic Cache"]
  W --> D1["Cloudflare D1 (SQLite)<br/>14 tables (metrics & cache)"]
  W --> G["Groq Free Tier<br/>Writer + Judge + Vision + Whisper"]
  W --> CF["Workers AI Free Tier<br/>bge-m3 + Gemma-4 Vision + Whisper"]
  W -.->|"Best-effort backup"| HF["Hugging Face Inference"]
```

### Question & Safety Pipeline

```mermaid
flowchart TD
  Q["User Question / Follow-up"] --> R{"Red-Flag Check<br/>(255 phrases)"}
  R -->|"Emergency / Self-harm"| RED["Red Card (immediate help)<br/>Never cached"]
  R -->|"Informational match"| INF["Continue + Emergency Aside"]
  R -->|"Clean"| C{"Cacheable?<br/>(Quick Ask, no history, general)"}
  INF --> C
  C -->|"Vectorize hit >= threshold"| HIT["Return Cached Answer (Green)<br/>+ Sample to hit_samples"]
  C -->|"Miss / Report Mode"| KB["Retrieve KB + File Passages"]
  KB --> WR["Writer LLM (qwen/qwen3.8-27b)"]
  WR --> JG["Cross-Family Judge (gpt-oss-20b)"]
  JG -->|"Full support + numbers match"| GRN["Green Card + Doctor Line"]
  JG -->|"Partial / Judge unavailable"| BLU["Blue Card + Doctor Line"]
  JG -->|"Unsupported / Off-topic / Non-human"| ORG["Orange Card (Decline safely)"]
```

---

## Confidence Labels & Safety Guardrails

<details>
<summary><strong>Click to expand: 4 Answer Labels & 2 Origin Tags</strong></summary>

| Label | Meaning | Highlighting |
| :--- | :--- | :--- |
| **Completely sure** (`green`) | Fully supported by the trusted sources or cited report passages shown. | Green line highlights |
| **Partly sure** (`blue`) | Partly supported, general info only, or judge/OCR confidence was limited. | Blue line highlights |
| **Not sure** (`orange`) | Off-topic, non-human report, or insufficient source support — advises seeing a doctor. | None |
| **Possible emergency** (`red`) | Urgent symptom or self-harm trigger — shows immediate emergency guidance (e.g. `112` in India). | None |

- **Origin Tags:**
  - `Checked against sources` — served from verified semantic cache.
  - `Freshly generated based on the sources provided` — generated live and verified against retrieved passages.

</details>

<details>
<summary><strong>Click to expand: Dual-Mode Report Reading (Enhanced vs Private)</strong></summary>

1. **Real-Text PDFs:** Extracted directly on-device via `pdfjs-dist` (no vision API call needed).
2. **Enhanced Reading (after one-time consent):** Preprocesses each page on-device (`<= 2000 px` long side, deskew if `|angle| > 1.5°`, JPEG `<= 1.2 MB`) and calls `POST /api/read-page` (`qwen/qwen3.8-27b` primary, `@cf/google/gemma-4-26b-a4b-it` fallback) with adaptive top/bottom tile retry for poor/sparse pages. Never stored or logged on the server.
3. **Private Reading (100% On-Device):** Runs upgraded Tesseract.js (`OEM.LSTM_ONLY`) with upscaling, contrast normalization, Bradley integral-image adaptive thresholding, deskew, and multi-PSM scoring. Also serves as automatic silent fallback if Enhanced reading is busy.

</details>

---

## Supported Languages & Input Modes

<details>
<summary><strong>Click to expand: 6 Languages, Limits, and Modes</strong></summary>

| Code | Language | Quick Ask Limit | Speech-to-Text | Report OCR |
| :--- | :--- | :--- | :--- | :--- |
| `en` | English | `100` words | Whisper (`en`) | Enhanced / Tesseract `eng` |
| `hi` | Hindi (`हिन्दी`) | `100` words | Whisper (`hi`) | Enhanced / Tesseract `hin` |
| `es` | Spanish (`Español`) | `100` words | Whisper (`es`) | Enhanced / Tesseract `spa` |
| `bn` | Bengali (`বাংলা`) | `100` words | Whisper (`bn`) | Enhanced / Tesseract `ben` |
| `zh` | Mandarin (`中文（简体）`) | `200` chars | Whisper (`zh`) | Enhanced / Tesseract `chi_sim` |
| `ja` | Japanese (`日本語`) | `200` chars | Whisper (`ja`) | Enhanced / Tesseract `jpn` |

*Report mode (with one or more attached files) has no 100-word Quick Ask limit and automatically includes all attached files plus the last 6 conversation turns.*

</details>

---

## Privacy & Device-Only Memory

<details>
<summary><strong>Click to expand: What Lives Where (Zero Server Chat Storage)</strong></summary>

| Data Type | Browser (`IndexedDB` / Storage) | Carethesis Server (`D1` / `Workers`) | External Providers |
| :--- | :--- | :--- | :--- |
| **Chats, files, page images, vectors** | Saved locally in `carethesis-device` (never in Temporary chat) | **Never stored or logged** | Pass-through only for requested passages / 1 page image |
| **Personal questions & voice audio** | Only in active chat / IndexedDB | **Never stored or logged** | Processed transiently (`observability.enabled = false`) |
| **Optional own API key** | `sessionStorage` (`carethesis.userKey`) — tab only | **Never stored or logged** | Sent in request header to chosen provider |
| **General non-personal Q/A** | — | Cached in `cache_entries` + `hit_samples` (scrubbed) | — |
| **Metrics & rate-limit counters** | — | Hashed daily visitor count (`usage_daily`) + latency/outcome metrics (`request_log`) | — |

</details>

---

## Tech Stack & $0/mo Free-Tier Budget

<details>
<summary><strong>Click to expand: Full Stack & Verified Engineering Numbers</strong></summary>

- **Frontend:** React 19, TypeScript (`strict: true`), Vite (`87.94 KB` gzip initial client JS bundle; `pdfjs-dist` & `tesseract.js` lazy-loaded), `idb` for IndexedDB.
- **Backend:** Cloudflare Workers + Hono (`53.70 KB` gzip Worker), Cloudflare D1, Cloudflare Vectorize (`1,024`-dim `bge-m3`), Cloudflare Workers AI.
- **AI Models (all open-weight):**
  - Writer & Vision OCR (primary): `qwen/qwen3.8-27b` (Groq)
  - Grounding & Equivalence Judge: `openai/gpt-oss-20b` (Groq — separate model family)
  - Vision OCR (backup): `@cf/google/gemma-4-26b-a4b-it` (Workers AI)
  - Speech-to-Text: `whisper-large-v3-turbo` (Groq) → `@cf/openai/whisper-large-v3-turbo` (Workers AI)
  - Embeddings: `@cf/baai/bge-m3` (Workers AI)
  - Text Backup: `openai/gpt-oss-120b:fastest` (Hugging Face Inference Providers)
- **Automated Tests:** `69` unit tests across `19` test files (`npm test`), `10` Playwright E2E flows across desktop & mobile (`npm run test:e2e`), and `4` WCAG 2.2 AA accessibility suites (`npm run test:a11y`).
- **Monthly Infrastructure Cost:** **`$0/month`** (100% free-tier services). See [docs/LIMITS.md](docs/LIMITS.md) and [docs/MODELS.md](docs/MODELS.md).

</details>

---

## Run Locally

<details>
<summary><strong>Click to expand: Setup, Migrations, Tests & Deploy Commands</strong></summary>

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure secrets:**
   ```bash
   cp .dev.vars.example .dev.vars
   # Add GROQ_API_KEY, HF_TOKEN (optional backup), and ADMIN_TOKEN
   ```
3. **Apply local D1 migrations:**
   ```bash
   npm run db:migrate:local
   ```
4. **Start local dev server (`http://localhost:5173`):**
   ```bash
   npm run dev
   ```
5. **Verify & test:**
   ```bash
   npm run typecheck   # TypeScript strict check (app, node, worker)
   npm test            # 69 unit tests (vitest)
   npm run test:e2e    # 10 mocked Playwright E2E flows (desktop & mobile)
   npm run test:a11y   # WCAG 2.2 AA Axe checks & 200% zoom
   npm run safety      # Multilingual safety red-flag evaluation
   npm run build       # Production client + Worker build
   npm run asksmoke    # End-to-end API smoke suite (requires dev server)
   npm run deploy      # Build & deploy to Cloudflare Workers
   ```

</details>

---

## Project Structure

<details>
<summary><strong>Click to expand: Directory Map</strong></summary>

```text
carethesis/
├── src/
│   ├── components/         # AppShell, Sidebar, SettingsModal, WelcomeCard, LegendBar
│   ├── features/
│   │   ├── chat/           # useChatStore, buildAskPayload, AnswerCard, Composer, TechDetails
│   │   ├── report/         # UploadFlow, ProgressRing, ReportViewer, reportUtils, ocr/
│   │   ├── key/            # Optional user Groq/HF API key popover
│   │   └── voice/          # MediaRecorder + WAV encoder + VoiceButton
│   ├── pages/              # HomePage, ChatPage, HowItWorksPage, DashboardPage, DevReadCheckPage
│   └── storage/            # IndexedDB repos (db, chatsRepo, settingsRepo, retention, exportImport)
├── worker/
│   ├── pipeline/           # ask, prompts, lane, pii, askHelpers
│   ├── routes/             # ask, readPage, embed, transcribe, admin, stats, diag, health
│   ├── safety/             # redflags + 255-phrase redflag-data (6 languages)
│   ├── services/           # llm, judge, vision, vectors, ratelimit, settings, adminAuth
│   └── lib/                # readParse, shadow, stats (wilson, kappa), text, visitor
├── shared/                 # Single source of truth: constants.ts, types.ts
├── migrations/             # D1 SQLite migrations (0001–0005)
├── eval/                   # Benchmark, eval, safety, and grounding test fixtures
├── scripts/                # Evaluation, smoke tests, KB ingestion, and build scripts
└── docs/                   # ARCHITECTURE.md, EVALUATION.md, PRIVACY.md, RESPONSIBLE_USE.md, RESULTS.json
```

</details>

---

## Limitations & Responsible Use

- **Not Medical Advice:** Carethesis is an educational demo built on free-tier AI models and public-domain MedlinePlus summaries. It is not a diagnostic tool and should never replace a clinician or emergency services. See [docs/RESPONSIBLE_USE.md](docs/RESPONSIBLE_USE.md), [docs/PRIVACY.md](docs/PRIVACY.md), and [SECURITY.md](SECURITY.md).
- **Knowledge Base Scope:** The MedlinePlus knowledge base (`349` chunks / `86` topics) is in English and retrieved cross-lingually via multilingual embeddings; non-English safety/benchmark phrases were machine-written/translated and await native-speaker review.
- **Measured Evaluation:** Published metrics live in [docs/RESULTS.json](docs/RESULTS.json), [docs/EVALUATION.md](docs/EVALUATION.md), and `/evaluation`.

## Credits & Licence

- Code released under the [MIT License](LICENSE).
- Medical reference summaries: [MedlinePlus.gov](https://medlineplus.gov/) (U.S. National Library of Medicine, public domain).
- Author: Sarvyagya Prakash · [Docs: Third-Party Licenses](docs/THIRD_PARTY.md)
