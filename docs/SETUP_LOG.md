# Carethesis — Part 1 Setup Log

- **Date:** 2026-12-03
- **Versions:**
  - Node.js: `v22.12.0`
  - npm: `10.9.0`
  - Wrangler: `4.170.0`
  - Vite: `8.4.1`
  - React: `19.3.1`
  - Hono: `4.13.23`

## Smoke Test Results

```text
Smoke test against http://localhost:5173

CHECK                    | RESULT | MS     | NOTE
-------------------------+--------+--------+-------------------------------------------
1. diag/config           | PASS   |     19 | All 4 bindings and 3 secrets present
2. diag/embed            | PASS   |    631 | dims=1024, sim(en,es)=0.9225, sim(en,unrelated)=0.3345
3. diag/vectorize        | PASS   |   3173 | Visible in 0.84s and cleaned up
4. diag/d1               | PASS   |     28 | Inserted, read back, deleted (remaining=0)
5a. groq-chat (main)     | PASS   |    221 | qwen/qwen3.8-27b replied "OK"
5b. groq-chat (judge)    | PASS   |    394 | openai/gpt-oss-20b replied "OK"
6. diag/judge-json       | WARN   |    874 | Valid JSON (paraphrase=different, trap=different)
7. diag/stt-groq         | PASS   |    316 | Transcribed: "Hello, my head hurts and I have a mild fever since yesterday."
8. diag/stt-cf           | PASS   |   1226 | Transcribed: "Hello, my head hurts and I have a mild fever since yesterday."
9. diag/hf-chat          | WARN   |    553 | HF backup unavailable (402: Purchase pre-paid credits to continue using Inference Providers. Alternatively, subscribe to PRO to get monthly included credits.) — best-effort backup only

All smoke checks completed with 0 FAILs.
```
