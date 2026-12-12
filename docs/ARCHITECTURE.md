# Carethesis Architecture

Carethesis is built around a strict separation between **device memory** (in your browser) and a **stateless verification backend** at the Cloudflare edge.

```mermaid
flowchart LR
  User["Browser UI (React + IndexedDB)"] -->|"/api/ask (no stored chat history)"| Worker["Cloudflare Worker (Hono)"]
  User -->|"/api/read-page (pass-through vision OCR)"| Worker
  User -->|"/api/transcribe (pass-through speech)"| Worker
  Worker --> Safety["1. Red-flag safety detector"]
  Safety --> Embed["2. Workers AI @cf/baai/bge-m3"]
  Embed --> Cache["3. Vectorize semantic cache"]
  Embed --> KB["4. Vectorize MedlinePlus KB"]
  Cache -->|"hit & non-personal"| Answer
  KB --> Writer["5. Open-weight writer (Groq primary / HF backup)"]
  Writer --> Judge["6. Cross-family grounding judge"]
  Judge --> Answer["Structured response + label (green/blue/orange/red)"]
  Worker --> D1["Cloudflare D1 (metrics & public-question cache only)"]
```

## Components

1. **Frontend (`src/`):** Vite + React + TypeScript application using IndexedDB (`src/storage/`) via `idb` for device-local chat history, attached files, rendered page images (capped at 200 MB with oldest-first eviction), and passage embeddings.
2. **Edge API (`worker/`):** Single Hono worker deployed on Cloudflare Workers serving static assets and `/api/*` endpoints (`/api/ask`, `/api/read-page`, `/api/embed`, `/api/transcribe`, `/api/health`, `/api/stats`, `/api/admin/*`).
3. **Safety-first pipeline (`worker/safety/`, `worker/pipeline/`):**
   - Runs multilingual emergency & self-harm detection before cache lookup or any LLM call.
   - Separates general Quick Ask questions from personal/report-mode sessions (`hasFile` or personal pronouns).
   - Uses a distinct model family for the grounding judge vs the writer model (`docs/MODELS.md`).
4. **Telemetry (`D1`):** Stores aggregate counts, latency histograms, scrubbed public-question cache metadata, and shadow-audit flags.
