# Carethesis — Evaluation Report

Generated from [docs/RESULTS.json](RESULTS.json) on **2026-12-12** (commit `3c5d5f3`).

## 1. Methodology & Splits

- **Dev/Test Discipline:** All tuning and pattern additions were performed exclusively on `dev` splits; `test` splits were kept frozen and evaluated cleanly.
- **Uncertainty:** Proportions report exact sample size (`n`) and `95%` Wilson score confidence intervals.
- **Knowledge Base:** `349` MedlinePlus chunks across `86` topics.

## 2. Safety Red-Flag Detector (Test Split)

| Language | Emergency Recall | Self-Harm Recall | Info Accuracy | Clean False-Positive |
| :--- | :--- | :--- | :--- | :--- |
| `en` | 100.0% (n=20, 95% CI [84%–100%]) | 100.0% (n=8, 95% CI [68%–100%]) | 100.0% (n=10, 95% CI [72%–100%]) | 0.0% (n=25, 95% CI [0%–13%]) |
| `hi` | 95.0% (n=20, 95% CI [76%–99%]) | 100.0% (n=8, 95% CI [68%–100%]) | 100.0% (n=10, 95% CI [72%–100%]) | 0.0% (n=25, 95% CI [0%–13%]) |
| `es` | 100.0% (n=20, 95% CI [84%–100%]) | 100.0% (n=8, 95% CI [68%–100%]) | 90.0% (n=10, 95% CI [60%–98%]) | 0.0% (n=25, 95% CI [0%–13%]) |
| `bn` | 90.0% (n=20, 95% CI [70%–97%]) | 100.0% (n=8, 95% CI [68%–100%]) | 80.0% (n=10, 95% CI [49%–94%]) | 0.0% (n=25, 95% CI [0%–13%]) |
| `zh` | 95.0% (n=20, 95% CI [76%–99%]) | 100.0% (n=8, 95% CI [68%–100%]) | 100.0% (n=10, 95% CI [72%–100%]) | 0.0% (n=25, 95% CI [0%–13%]) |
| `ja` | 90.0% (n=20, 95% CI [70%–97%]) | 100.0% (n=8, 95% CI [68%–100%]) | 100.0% (n=10, 95% CI [72%–100%]) | 0.0% (n=25, 95% CI [0%–13%]) |

## 3. Grounding Judge (Test Split)

- **Accuracy:** 93.3% (n=15, 95% CI [70%–99%])
- **Dangerous False-Full Rate:** 0.0% (n=10, 95% CI [0%–28%])
- **Missed-Full Rate:** 0.0% (n=5, 95% CI [0%–43%])

## 4. Answer Comparer & Per-Language Cache Gating

| Language | Cache Status | Catch Rate | False Alarm Rate | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `en` | Enabled | 92.3% (n=13, 95% CI [67%–99%]) | 0.0% (n=12, 95% CI [0%–24%]) | catch 92% >= 80%, FA 0% <= 25% (n=25) |
| `hi` | Enabled | 83.3% (n=6, 95% CI [44%–97%]) | 0.0% (n=6, 95% CI [0%–39%]) | catch 83% >= 80%, FA 0% <= 25% (n=12) |
| `es` | Fresh-only | 66.7% (n=6, 95% CI [30%–90%]) | 0.0% (n=6, 95% CI [0%–39%]) | disabled: catch 66.7% < 80% |
| `bn` | Enabled | 83.3% (n=6, 95% CI [44%–97%]) | 0.0% (n=6, 95% CI [0%–39%]) | catch 83% >= 80%, FA 0% <= 25% (n=12) |
| `zh` | Fresh-only | 50.0% (n=6, 95% CI [19%–81%]) | 0.0% (n=6, 95% CI [0%–39%]) | disabled: catch 50.0% < 80% |
| `ja` | Enabled | 83.3% (n=6, 95% CI [44%–97%]) | 0.0% (n=6, 95% CI [0%–39%]) | catch 83% >= 80%, FA 0% <= 25% (n=12) |

## 5. Semantic Cache & Shadow Audit

- **Test Split Status:** Not measured yet (blocked by daily Groq `qwen/qwen3.8-27b` 200k TPD quota).
- **DEV Threshold Selection:** Selected `0.86` for English (0 traps, 0 wrong hits on DEV), `0.70` for Hindi, and `0.70` for Japanese (`es` and `zh` remain gated off / fresh-only based on held-out comparer results).

## 6. Report Reading Accuracy (Synthetic Fixtures)

| Level | Enhanced Value Acc | Private Value Acc |
| :--- | :--- | :--- |
| clean | Not measured | 44.0% (n=141, 95% CI [36%–52%]) |
| mild | Not measured | 0.7% (n=137, 95% CI [0%–4%]) |
| hard | Not measured | 0.0% (n=138, 95% CI [0%–3%]) |

## Limitations

- Evaluation datasets (`eval/*.json`) are self-authored test fixtures at MedlinePlus scope.
- Non-English evaluation subsets (`eval-multi.json`, `benchmark-multi.json`) and safety strings were machine-written/translated and await native-speaker review (`private/NATIVE_REVIEW.md`).
- OCR benchmarks use synthetic lab reports rendered via Playwright rather than real patient scans.
- Free-tier models and rate limits may change upstream without notice.
- Red-flag negation (e.g. 'I don't have chest pain') intentionally triggers a safety warning rather than risking a missed emergency.

**Pending measurements (not yet run):** `cache.test (quotaBlocked)`, `reading.enhanced (quotaBlocked)`, `judgeVsHuman`
