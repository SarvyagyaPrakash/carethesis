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

## Part 2A Results (2026-12-04)

### 1. Starter Benchmark (`npm run bench -- eval/starter-benchmark.json`)

- **Seeds:** 5/6 seeded (`green`), 1/6 (`s2`) not cached (`blue`)
- **Vectorize readiness:** `89.0 s` (`probe p1 score=0.9173`)
- **Avg cache lookup:** `551 ms` | **Avg fresh:** `2,630 ms`

```text
THRESH | HITS | WRONG | TRAPS | HIT_RATE | WRONG_HIT_RATE
-------+------+-------+-------+----------+---------------
0.70   |    2 |     2 |     1 |      25% |           100%
0.72   |    2 |     2 |     1 |      25% |           100%
0.74   |    2 |     2 |     1 |      25% |           100%
0.76   |    2 |     2 |     1 |      25% |           100%
0.78   |    1 |     1 |     0 |      13% |           100%
0.80   |    1 |     1 |     0 |      13% |           100%
0.82   |    1 |     1 |     0 |      13% |           100%
0.84   |    1 |     1 |     0 |      13% |           100%
0.86   |    1 |     1 |     0 |      13% |           100%
0.88   |    1 |     1 |     0 |      13% |           100%
0.90   |    1 |     1 |     0 |      13% |           100%
0.92   |    0 |     0 |     0 |       0% |            n/a
0.94   |    0 |     0 |     0 |       0% |            n/a
0.96   |    0 |     0 |     0 |       0% |            n/a
0.98   |    0 |     0 |     0 |       0% |            n/a
```

*(Note: `p1` matched `0.9173`, `t1` trap scored `0.7655` and was rejected at `>= 0.78`; `matchedGrp` was `null` because an earlier smoke-test vector was still pending deletion in Vectorize.)*

### 2. Starter Eval (`npm run eval -- eval/starter-eval.json`)

```text
SCOPE   | PAIRS | CATCH_RATE | FALSE_ALARM | AGREEMENT | KAPPA
--------+-------+------------+-------------+-----------+------
overall |     6 |     100.0% |        0.0% |    100.0% | 1.000
en      |     6 |     100.0% |        0.0% |    100.0% | 1.000
```

### 3. Ask Smoke (`npm run asksmoke`)

- **18 scenarios:** `16 PASS, 2 WARN, 0 FAIL`
- **Cache hit (Scenario 6):** `origin=cache, sim=0.9173, ms=1221` (vs fresh `2609 ms`)
- **WARNs:** Scenario 13 (`DAILY_LIMIT_OVERRIDE!=3`) and Scenario 15 (`groqFail=502` because HF free monthly credits are exhausted).
