# Carethesis — Free-Tier Limits & Quotas

All services used in Carethesis are on free tiers with no credit card.

## 1. Groq (Free Tier — Organization-Wide)

Limits apply across the whole Groq organization/account (verify live in Groq Console → Settings → Limits):

| Model ID | Role | RPM | RPD | TPM | TPD | ASH | ASD |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `qwen/qwen3.8-27b` | Main writer & Vision OCR (primary) | 30 | 1,000 | 8,000 | 200,000 | — | — |
| `openai/gpt-oss-20b` | Judge | 30 | 1,000 | 8,000 | 200,000 | — | — |
| `whisper-large-v3-turbo` | Speech-to-text (primary) | 20 | 2,000 | — | — | 7,200 s | 28,800 s |

*Note: `RPM` = requests/min, `RPD` = requests/day, `TPM` = tokens/min, `TPD` = tokens/day, `ASH` = audio seconds/hour, `ASD` = audio seconds/day. For Vision OCR on `qwen/qwen3.8-27b`: max 20 MB/request, max 3 images/request, 2,048 input tokens per image.*

## 2. Cloudflare (Free Tier)

- **Workers:** 100,000 requests/day, 10 ms CPU time per request (time waiting on network/AI calls does not count toward CPU), 128 MB memory, 50 external subrequests per request.
- **Workers AI:** 10,000 neurons/day:
  - `@cf/openai/whisper-large-v3-turbo`: ~46.6 neurons per audio minute
  - `@cf/baai/bge-m3`: ~1,075 neurons per million tokens
- **Vectorize:** 5,000,000 stored dimensions total and 30,000,000 queried dimensions per month (at 1,024 dims/vector, ~4,882 vectors max; Carethesis caps `CACHE_MAX_ENTRIES` at 1,500 + `KB_MAX_CHUNKS` at 800 = 2,300 vectors = 2,355,200 dims).
- **D1:** 5 GB storage, 5,000,000 rows read/day, 100,000 rows written/day.

## 3. Hugging Face Inference Providers (Free Tier)

- Small free monthly credits (used only as a best-effort backup when Groq fails or is rate-limited).

## What this means for us

Our biggest daily bottleneck is Groq's **8,000 tokens/minute** and **200,000 tokens/day** per model, plus **10,000 Workers AI neurons/day** and **~4,800 total Vectorize vectors**. That is why Carethesis enforces a 100-word Quick Ask limit, caches verified general answers in Vectorize + D1 so repeat questions cost zero LLM tokens, and caps each visitor at 40 questions and 600 voice seconds per day.

## Measured Baselines (Part 1 Smoke Test, 2026-12-03)

- **Vectorize visibility delay (time until a new vector is searchable):** `0.84 s` (after initial index warmup; total upsert+poll+cleanup `3,173 ms`)
- **Workers AI `bge-m3` (3 texts):** `631 ms`
- **D1 insert + read + delete:** `28 ms`
- **Groq main (`qwen/qwen3.8-27b`):** `221 ms`
- **Groq judge (`openai/gpt-oss-20b`):** `394 ms` (2-pair JSON eval: `874 ms`)
- **Groq Whisper (`whisper-large-v3-turbo`):** `316 ms`
- **Workers AI Whisper (`@cf/openai/whisper-large-v3-turbo`):** `1,226 ms`
- **Hugging Face backup (`openai/gpt-oss-120b:fastest`):** `553 ms` (returned HTTP 402 credits exhausted; treated as best-effort WARN)

## MedlinePlus KB Probe Thresholds (Stage 5.6, 2026-12-04)

- **Indexed chunks:** `349` chunks from `86` English MedlinePlus topics in `carethesis-kb`.
- **Top probe scores:**
  - `"What is a normal fasting blood sugar?"` → `0.6054` (`Prediabetes`)
  - `"chest pain causes"` → `0.7434` (`Chest Pain`)
  - `"¿Qué es la anemia?"` → `0.6887` (`Anemia`)
  - `"Who won the cricket match yesterday?"` (off-topic) → `0.3328` (`Dehydration`)
- **Chosen thresholds in `shared/constants.ts`:** `kbMinScore = 0.45` (cleanly above `0.3328` off-topic ceiling and below `0.6054` health floor), `lowSupportScore = 0.52`.
