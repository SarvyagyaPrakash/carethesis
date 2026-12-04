# Carethesis — Model Roles & Design Notes

## Model Roster

| Role | Provider | Model ID | Why this model |
| :--- | :--- | :--- | :--- |
| Main writer | Groq | `qwen/qwen3.8-27b` | Open-weight, strong multilingual quality across all 6 languages (`en`, `hi`, `es`, `bn`, `zh`, `ja`), fast on Groq. *(Replaced `llama-3.3-70b-versatile`, which is no longer on Groq's free tier.)* |
| LLM Judge | Groq | `openai/gpt-oss-20b` | Open-weight, fast, and from a **different model family** (OpenAI `gpt-oss` vs Alibaba `Qwen`). |
| Backup writer | Hugging Face Inference Providers | `openai/gpt-oss-120b:fastest` | Open-weight fallback when Groq is unavailable or rate-limited. |
| Speech-to-text (primary) | Groq | `whisper-large-v3-turbo` | Multilingual Whisper transcription with low latency. |
| Speech-to-text (backup) | Cloudflare Workers AI | `@cf/openai/whisper-large-v3-turbo` | On-platform fallback if Groq Whisper quota is exhausted. |
| Embeddings | Cloudflare Workers AI | `@cf/baai/bge-m3` | Multilingual 1,024-dimensional embeddings for cross-language semantic cache and KB search. |
| Vision OCR (primary) | Groq | `qwen/qwen3.8-27b` | Multimodal open-weight model supporting JSON mode, high-accuracy document transcription & bounding boxes. |
| Vision OCR (backup) | Cloudflare Workers AI | `@cf/google/gemma-4-26b-a4b-it` | Open-weight multimodal fallback (256K context) for reading photos/scans when Groq is busy. |

## Why the judge differs from the writer

If the same model family both writes an answer and judges it, it tends to share the same blind spots and biases ("self-preference"). Using `qwen/qwen3.8-27b` to write and `openai/gpt-oss-20b` to verify groundedness and cache equivalence gives independent checking.

## Parameter & API Quirks

- **Hugging Face (`openai/gpt-oss-120b:fastest`):** Responses may include reasoning fields; Carethesis reads only `choices[0].message.content`.
- **Groq Whisper (`whisper-large-v3-turbo`):** Sent as `multipart/form-data` with `response_format=json` and `temperature=0`.
- **Workers AI Whisper (`@cf/openai/whisper-large-v3-turbo`):** Expects base64-encoded audio bytes (`Buffer.from(bytes).toString("base64")` via `nodejs_compat`).
- **Reasoning / thinking tokens:** Reasoning-capable models (`qwen/qwen3.8-27b`, `openai/gpt-oss-20b`) should not be given tiny `max_tokens` limits (e.g. `< 100`), otherwise they can exhaust tokens before emitting `message.content`.
