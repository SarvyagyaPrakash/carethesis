import {
  CACHE_TOOLTIP,
  LABELS,
  NOT_MEDICAL_ADVICE,
  ORIGIN_LABELS,
  PRIVACY_FILE_LINE,
  PRIVACY_MAIN,
  type LabelId,
} from "../../shared/constants";
import { Icon } from "../components/icons";
import { Reveal } from "../components/Reveal";

export default function HowItWorksPage() {
  return (
    <div
      className="container"
      style={{ paddingTop: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}
    >
      <h1>How Carethesis works</h1>
      <p style={{ color: "var(--ink-2)", fontSize: "var(--fs-2)" }}>
        {NOT_MEDICAL_ADVICE}
      </p>

      <Reveal index={0}>
        <section className="card">
          <h2 style={{ marginBottom: "var(--s2)" }}>1. What Carethesis is (and is not)</h2>
          <p>
            Carethesis is an educational demo that explains health topics in plain words, in your
            chosen language, using trusted public-health sources. It is not a doctor, it never
            diagnoses conditions, and it cannot replace an in-person medical visit.
          </p>
        </section>
      </Reveal>

      <Reveal index={1}>
        <section className="card card-sage">
          <h2 style={{ marginBottom: "var(--s2)" }}>2. Quick Ask</h2>
          <p>
            When you type or speak a general question without attaching a file, Carethesis keeps
            answers short and calm (up to 100 words, or 200 characters in Chinese and Japanese).
            Every question passes an instant safety check first so possible emergencies get urgent
            guidance right away.
          </p>
        </section>
      </Reveal>

      <Reveal index={2}>
        <section className="card card-lavender">
          <h2 style={{ marginBottom: "var(--s2)" }}>3. Report mode and your file</h2>
          <p>
            When you attach an image or PDF, your browser reads the text right on your device. Only
            the short passages relevant to your question are sent for an answer, with no word-count
            limit, and nothing from your file is ever saved to the shared cache.
          </p>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card">
          <h2 style={{ marginBottom: "var(--s3)" }}>4. The four confidence colours</h2>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Confidence colour meanings">
            <table>
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Meaning</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(LABELS) as LabelId[]).map((id) => {
                  const item = LABELS[id];
                  return (
                    <tr key={id}>
                      <td>
                        <span
                          className="chip"
                          style={{
                            background: `var(--label-${id}-soft)`,
                            color: `var(--label-${id})`,
                            borderColor: `var(--label-${id})`,
                          }}
                        >
                          <Icon name={item.icon} size={15} />
                          {item.title}
                        </span>
                      </td>
                      <td>{item.meaning}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card card-soft">
          <h2 style={{ marginBottom: "var(--s2)" }}>
            5. “{ORIGIN_LABELS.cache}” vs “{ORIGIN_LABELS.fresh}”
          </h2>
          <p style={{ marginBottom: "var(--s2)" }}>
            Common general questions that received a green (“Completely sure”) answer may be reused
            from our verified cache so replies arrive faster and save AI energy.
          </p>
          <p style={{ color: "var(--ink-2)", fontSize: "var(--fs-0)" }}>{CACHE_TOOLTIP}</p>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card">
          <h2 style={{ marginBottom: "var(--s2)" }}>6. Highlights in your file</h2>
          <p>
            In Report mode, clicking a file source opens your document with the matching lines
            highlighted—green for passages that fully support the answer, and blue for passages that
            partly support it. Orange and red answers never show highlights.
          </p>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card card-coral">
          <h2 style={{ marginBottom: "var(--s2)" }}>7. Languages and voice</h2>
          <p>
            Carethesis supports English, Hindi, Spanish, Bengali, Mandarin Chinese (Simplified), and
            Japanese. You can speak into your microphone (up to 60 seconds), review and edit the
            transcript before sending, and choose your reply language from the dropdown beside the
            prompt box.
          </p>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card card-sage">
          <h2 style={{ marginBottom: "var(--s2)" }}>8. Privacy</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <p>{PRIVACY_MAIN}</p>
            <p>{PRIVACY_FILE_LINE}</p>
            <p>
              To prevent abuse of free quotas, a fair-use counter stores only a scrambled visitor
              code for one day—never your IP address or question text.
            </p>
          </div>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card">
          <h2 style={{ marginBottom: "var(--s2)" }}>9. Your own API key</h2>
          <p>
            You may optionally paste your own Groq or Hugging Face API key. It stays in this browser
            tab (`sessionStorage`), travels over HTTPS to reach the main answer model only, and is
            never logged or stored on our server.
          </p>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card card-lavender">
          <h2 style={{ marginBottom: "var(--s2)" }}>10. Good to know</h2>
          <p>
            Because Carethesis runs entirely on free-tier AI services, replies can occasionally slow
            down or fall back to a backup model. On-device OCR works best on straight, well-lit
            printed reports; tilted photos are straightened automatically, and handwriting can be
            unreliable—always double-check numbers yourself.
          </p>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card">
          <h2 style={{ marginBottom: "var(--s2)" }}>11. Sources</h2>
          <p>
            Library passages come from{" "}
            <a href="https://medlineplus.gov/" target="_blank" rel="noopener noreferrer">
              MedlinePlus.gov
            </a>{" "}
            (U.S. National Library of Medicine). {NOT_MEDICAL_ADVICE}
          </p>
        </section>
      </Reveal>

      <Reveal index={0}>
        <section className="card card-soft">
          <h2 style={{ marginBottom: "var(--s2)" }}>12. Why instant answers are off for some languages</h2>
          <p>
            Before Carethesis enables cached instant answers for a language, our automated judge must pass accuracy and false-alarm checks on test pairs in that language. If a language falls short of the safety threshold, Carethesis automatically runs it in fresh-only mode so every question is checked live against sources.
          </p>
        </section>
      </Reveal>
    </div>
  );
}
