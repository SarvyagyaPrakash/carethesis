import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { NOT_MEDICAL_ADVICE, type LabelId, type LangCode } from "../../shared/constants";
import type { PassageRef, SourceRef } from "../../shared/types";
import { Icon } from "../components/icons";
import { LegendBar } from "../components/LegendBar";
import { Reveal } from "../components/Reveal";
import { ChatPanel } from "../features/chat/ChatPanel";
import { KeyPopover } from "../features/key/KeyPopover";
import { ReportViewer } from "../features/report/ReportViewer";
import type { ReportSession } from "../features/report/reportTypes";
import { topKPassages } from "../features/report/retrieval";
import { UploadFlow } from "../features/report/UploadFlow";
import { embedApi } from "../lib/api";
import { getSavedLang, getUserKey, setSavedLang } from "../lib/storage";

export default function HomePage() {
  const [lang, setLang] = useState<LangCode>(() => getSavedLang());
  const [showTech, setShowTech] = useState(false);
  const [hasUserKey, setHasUserKey] = useState(() => Boolean(getUserKey()));
  const [keyOpen, setKeyOpen] = useState(false);

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [reportSession, setReportSession] = useState<ReportSession | null>(null);
  const [viewerState, setViewerState] = useState<{
    open: boolean;
    sources: SourceRef[];
    focusId: string | null;
    label: LabelId;
  }>({ open: false, sources: [], focusId: null, label: "blue" });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleLangChange = (next: LangCode) => {
    setLang(next);
    setSavedLang(next);
  };

  const clearReport = useCallback(() => {
    setReportSession((prev) => {
      if (prev) {
        for (const p of prev.pages) URL.revokeObjectURL(p.imageUrl);
      }
      return null;
    });
    setViewerState({ open: false, sources: [], focusId: null, label: "blue" });
  }, []);

  const selectPassagesForQuestion = useCallback(
    async (question: string): Promise<PassageRef[]> => {
      if (!reportSession) return [];
      const chosen =
        reportSession.passages.length <= 6
          ? reportSession.passages
          : topKPassages(
              (await embedApi([question]))[0] ?? [],
              reportSession.vectors,
              reportSession.passages,
              4,
            );
      // Never send bounding boxes to the server.
      return chosen.map(({ id, text, page, ocrConfidence }) => ({
        id,
        text,
        page,
        ocrConfidence,
      }));
    },
    [reportSession],
  );

  const scrollToComposer = () => {
    const el = document.getElementById("chat-section");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => textareaRef.current?.focus(), 250);
  };

  return (
    <div className="container">
      <section className="hero">
        <h1>Health questions, answered gently.</h1>
        <p className="hero-sub">
          Plain-language information, checked against trusted sources, in your language.
        </p>
        <div className="hero-actions">
          <button type="button" className="btn btn-primary" onClick={scrollToComposer}>
            Ask Carethesis
          </button>
          <Link to="/how-it-works" className="btn btn-secondary">
            How it works
          </Link>
        </div>
        <span className="chip chip-sage">
          <Icon name="shield" size={16} />
          Free · Private by design · Not medical advice
        </span>
      </section>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,application/pdf"
        className="sr-only"
        aria-label="Choose an image or PDF report"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = "";
          if (f) setPendingFile(f);
        }}
      />

      <ChatPanel
        lang={lang}
        onLangChange={handleLangChange}
        showTechDefault={showTech}
        hasFile={Boolean(reportSession)}
        fileName={reportSession?.fileName}
        selectPassagesForQuestion={selectPassagesForQuestion}
        onClearFile={clearReport}
        onAttachClick={() => fileInputRef.current?.click()}
        onDropFile={(f) => setPendingFile(f)}
        onKeyClick={() => setKeyOpen(true)}
        hasUserKey={hasUserKey}
        onUserKeyRemoved={() => setHasUserKey(false)}
        onOpenSource={(sources, focusId, label) =>
          setViewerState({ open: true, sources, focusId, label })
        }
        textareaRef={textareaRef}
      />

      <LegendBar showTech={showTech} onToggleTech={setShowTech} />

      <div className="feature-grid">
        <Reveal index={0}>
          <article className="feature-card card-sage">
            <Icon name="check" size={22} />
            <h3 style={{ fontSize: "var(--fs-2)" }}>Checked against sources</h3>
            <p>Every answer shows how sure we are, with the passage it came from.</p>
          </article>
        </Reveal>

        <Reveal index={1}>
          <article className="feature-card card-lavender">
            <Icon name="shield" size={22} />
            <h3 style={{ fontSize: "var(--fs-2)" }}>Your file stays on your device</h3>
            <p>We read it right here in your browser.</p>
          </article>
        </Reveal>

        <Reveal index={2}>
          <article className="feature-card card-coral">
            <Icon name="globe" size={22} />
            <h3 style={{ fontSize: "var(--fs-2)" }}>Speak or type in 6 languages</h3>
            <p>English, Hindi, Spanish, Bengali, Mandarin Chinese, Japanese.</p>
          </article>
        </Reveal>
      </div>

      <Reveal index={0}>
        <section className="card card-sage closing-card">
          <h2 style={{ fontSize: "var(--fs-3)" }}>Take a breath. Ask one thing at a time.</h2>
          <p style={{ color: "var(--ink-2)" }}>{NOT_MEDICAL_ADVICE}</p>
        </section>
      </Reveal>

      <UploadFlow
        pendingFile={pendingFile}
        defaultLang={lang}
        onCancel={() => setPendingFile(null)}
        onReady={(session) => {
          clearReport();
          setReportSession(session);
          setPendingFile(null);
        }}
      />

      <ReportViewer
        open={viewerState.open}
        session={reportSession}
        sources={viewerState.sources}
        answerLabel={viewerState.label}
        initialSourceId={viewerState.focusId}
        onClose={() => setViewerState((s) => ({ ...s, open: false }))}
      />

      <KeyPopover
        open={keyOpen}
        onClose={() => setKeyOpen(false)}
        onChanged={() => setHasUserKey(Boolean(getUserKey()))}
      />
    </div>
  );
}
