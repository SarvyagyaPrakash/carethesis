import { useCallback, useEffect, useRef, useState } from "react";
import { INPUT_LIMITS } from "../../../shared/constants";

export type RecorderState = "idle" | "recording" | "processing";

export function useRecorder(onRecorded: (blob: Blob) => Promise<void>) {
  const [state, setState] = useState<RecorderState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const cleanup = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    recorderRef.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        cleanup();
        setSeconds(0);
        if (wasCancelled || blob.size === 0) {
          setState("idle");
          return;
        }
        setState("processing");
        try {
          await onRecorded(blob);
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : "Could not transcribe audio.");
        } finally {
          setState("idle");
        }
      };

      recorder.start();
      setState("recording");
      setSeconds(0);

      timerRef.current = window.setInterval(() => {
        setSeconds((prev) => {
          const next = prev + 1;
          if (next >= INPUT_LIMITS.audioMaxSeconds) {
            recorder.stop();
          }
          return next;
        });
      }, 1000);
    } catch (err: unknown) {
      cleanup();
      setState("idle");
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setError("Microphone permission denied. Please allow mic access in your browser.");
      } else if (err instanceof DOMException && err.name === "NotFoundError") {
        setError("No microphone found on this device.");
      } else {
        setError("Could not start microphone.");
      }
    }
  }, [cleanup, onRecorded]);

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }, []);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      cleanup();
      setState("idle");
    }
  }, [cleanup]);

  return { state, seconds, error, setError, start, stop, cancel };
}
