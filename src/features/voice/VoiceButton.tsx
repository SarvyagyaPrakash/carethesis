import { useCallback, useState } from "react";
import type { LangCode } from "../../../shared/constants";
import { Icon } from "../../components/icons";
import { transcribeApi } from "../../lib/api";
import { useRecorder } from "./useRecorder";
import { blobToWav16kMono } from "./wav";

export function VoiceButton({
  lang,
  disabled,
  onTranscript,
}: {
  lang: LangCode;
  disabled?: boolean;
  onTranscript: (text: string, provider: "groq" | "cloudflare") => void;
}) {
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const handleRecorded = useCallback(
    async (rawBlob: Blob) => {
      const wavBlob = await blobToWav16kMono(rawBlob);
      const res = await transcribeApi(wavBlob, lang);
      if (res.text) {
        onTranscript(res.text, res.provider);
        const providerLabel = res.provider === "groq" ? "Groq Whisper" : "Cloudflare Whisper";
        setStatusNote(`Check the transcript, then send (${providerLabel}).`);
      } else {
        setStatusNote("No speech detected. Try speaking closer to the microphone.");
      }
    },
    [lang, onTranscript],
  );

  const { state, seconds, error, start, stop, cancel } = useRecorder(handleRecorded);

  if (state === "recording") {
    return (
      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
        <button
          type="button"
          className="icon-btn is-recording"
          style={{ borderColor: "var(--label-red)", color: "var(--label-red)" }}
          onClick={stop}
          aria-label={`Stop recording (${seconds}s)`}
          title="Stop recording"
        >
          <Icon name="mic" />
        </button>
        <span style={{ fontSize: "var(--fs-0)", fontVariantNumeric: "tabular-nums" }}>
          {seconds}s
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={cancel}
          aria-label="Cancel recording"
          title="Cancel"
        >
          <Icon name="close" size={15} />
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
      <button
        type="button"
        className="icon-btn"
        disabled={disabled || state === "processing"}
        onClick={() => {
          setStatusNote(null);
          void start();
        }}
        aria-label={state === "processing" ? "Transcribing audio…" : "Speak your question"}
        title={state === "processing" ? "Transcribing…" : "Voice input"}
      >
        <Icon name="mic" />
      </button>
      {(error || statusNote) && (
        <span
          role="status"
          style={{
            position: "absolute",
            left: 12,
            bottom: -24,
            fontSize: "0.8rem",
            color: error ? "var(--label-red)" : "var(--ink-2)",
          }}
        >
          {error ?? statusNote}
        </span>
      )}
    </div>
  );
}
