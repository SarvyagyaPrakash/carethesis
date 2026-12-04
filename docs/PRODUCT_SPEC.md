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

## 14. Fix Pack 1 (Reading, Device Memory, Always-On Context)
- **Reading modes:** Enhanced reading (`POST /api/read-page`, pass-through Groq vision `qwen/qwen3.8-27b` with Cloudflare `@cf/google/gemma-4-26b-a4b-it` fallback, after one-time user consent) and Private on-device OCR (upgraded Tesseract with contrast normalization + Bradley adaptive thresholding + deskew + LSTM-only). Real-text PDF pages use pdf.js text directly.
- **Device memory:** Chats, attached files, compressed page images, passages, and vectors persist only in the browser's IndexedDB (`carethesis-device`). Temporary chats write nothing to IndexedDB. Settings supports retention (`Forever`, `90`, `30` days), JSON export, and full device wipe.
- **Always-on file context & multi-file:** Any chat with attached files stays in Report mode for every question, sending all passages (or first passage per file + top similarity matches) plus the last 6 conversation messages.
- **Safety & UI:** Non-human veterinary reports return `NONHUMAN_MESSAGE` (`<nonhuman/>`) without human reference ranges. Attach flow shows a calm progress ring with percentage and compact file cards (no image thumbnails except in the on-demand viewer).
