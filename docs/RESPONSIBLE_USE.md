# Responsible Use & Known Limitations

Carethesis is an **educational engineering demonstration**. It is **not** a medical device, does not diagnose conditions, does not recommend treatments or medication doses, and is **not** a substitute for qualified clinical care.

## Emergency Disclaimer

If someone has severe symptoms (chest pain, trouble breathing, stroke signs, severe bleeding, allergic swelling, seizures, or thoughts of self-harm), **do not rely on any web app** — contact local emergency services immediately.

## Known Technical & Safety Limitations

1. **Safety red-flag negation (deliberately conservative):** Phrases such as *"I do not have chest pain"* still trigger the emergency warning because Carethesis errs on the side of caution over missing real emergencies.
2. **Machine-written non-English safety & eval sets:** English safety and benchmark prompts were authored manually; `hi`, `es`, `bn`, `zh`, and `ja` safety phrases and multilingual benchmarks are **machine-written / machine-translated and have not yet been reviewed by native medical speakers**.
3. **Language cache gating:** Semantic caching is disabled ("fresh-only") for any language that does not meet our measured comparer quality bar in `docs/RESULTS.json`.
4. **Non-human reports:** If an uploaded report identifies a non-human species (such as veterinary labs like feline or canine panels), Carethesis explicitly refuses interpretation rather than applying human reference ranges.
5. **What the grounding judge cannot catch:** The judge verifies claims against the passages supplied to it (either retrieved MedlinePlus chunks or extracted report text). It cannot verify facts missing from the corpus or detect pre-existing OCR errors in heavily degraded scans.
6. **Private vs. Enhanced OCR:** On-device Tesseract (`Private` mode) offers strong privacy but lower accuracy on skewed, low-light, or complex multi-column tables than opt-in vision reading (`Enhanced` mode).
