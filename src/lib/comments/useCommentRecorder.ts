"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Lightweight voice recorder for comments — mirrors the composer's
// recorder but trimmed to what the comment composer needs:
//   - tap-to-start, tap-to-stop (no hold-to-record)
//   - live amplitude bars via AnalyserNode
//   - tracks elapsed time in seconds
//   - produces a Blob + duration on stop, discardable before send
//
// All AudioContext / MediaStream handles are released on stop or
// discard so we don't hold the mic indefinitely.

const BAR_COUNT = 40;

type RecorderState = "idle" | "recording" | "paused" | "ready";

// Exported because the composer's "send while recording" button needs
// to pass the just-finalized clip straight into handleSubmit — React
// hasn't flushed the hook's internal state yet at that point.
export type FinalizedRecording = {
  blob: Blob;
  mimeType: string;
  fileName: string;
  fileSize: number;
  duration: number;
};

export function useCommentRecorder() {
  const [state, setState] = useState<RecorderState>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(() =>
    new Array(BAR_COUNT).fill(0),
  );
  const [finalized, setFinalized] = useState<FinalizedRecording | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);

  const cleanup = useCallback(() => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (timerRef.current != null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    recorderRef.current = null;
    chunksRef.current = [];
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    analyserRef.current = null;
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) t.stop();
    }
    streamRef.current = null;
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  const start = useCallback(async () => {
    if (state !== "idle") return;
    setFinalized(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Analyser → live levels.
      // Cast window to any once to bridge the old webkitAudioContext.
      const AudioCtx: typeof AudioContext =
        window.AudioContext ||
        (
          window as unknown as {
            webkitAudioContext: typeof AudioContext;
          }
        ).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length); // 0..1
        const level = Math.min(1, rms * 3);
        setLevels((prev) => {
          const next = prev.slice(1);
          next.push(level);
          return next;
        });
        rafRef.current = requestAnimationFrame(tick);
      };

      // Pick a reasonable mimeType — Safari prefers audio/mp4, others webm.
      const candidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ];
      const mimeType =
        candidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.start(200);

      startedAtRef.current = Date.now();
      setElapsed(0);
      timerRef.current = window.setInterval(() => {
        setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 500);
      rafRef.current = requestAnimationFrame(tick);
      setState("recording");
    } catch {
      cleanup();
      setState("idle");
    }
  }, [cleanup, state]);

  const stopAndFinalize = useCallback(async (): Promise<FinalizedRecording | null> => {
    const recorder = recorderRef.current;
    if (!recorder) {
      cleanup();
      setState("idle");
      return null;
    }
    const duration = Math.max(1, Math.floor((Date.now() - startedAtRef.current) / 1000));
    const blob: Blob = await new Promise((resolve) => {
      recorder.onstop = () => {
        const chunks = chunksRef.current;
        resolve(new Blob(chunks, { type: chunks[0]?.type || recorder.mimeType || "audio/webm" }));
      };
      try {
        recorder.stop();
      } catch {
        resolve(new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" }));
      }
    });

    const mimeType = blob.type || "audio/webm";
    const ext = mimeType.includes("mp4") ? "m4a" : "webm";
    const result: FinalizedRecording = {
      blob,
      mimeType,
      fileName: `comment-audio-${Date.now()}.${ext}`,
      fileSize: blob.size,
      duration,
    };
    cleanup();
    setFinalized(result);
    setState("idle");
    setLevels(new Array(BAR_COUNT).fill(0));
    setElapsed(0);
    return result;
  }, [cleanup]);

  const discard = useCallback(() => {
    cleanup();
    setFinalized(null);
    setState("idle");
    setLevels(new Array(BAR_COUNT).fill(0));
    setElapsed(0);
  }, [cleanup]);

  const pause = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return;
    try {
      recorder.pause();
    } catch {
      return;
    }
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setState("paused");
  }, []);

  const resume = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "paused") return;
    try {
      recorder.resume();
    } catch {
      return;
    }
    // Reset the "started at" offset so elapsed keeps counting from the
    // mark we paused at, not from zero.
    startedAtRef.current = Date.now() - elapsed * 1000;
    timerRef.current = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 500);

    const analyser = analyserRef.current;
    if (analyser) {
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const level = Math.min(1, rms * 3);
        setLevels((prev) => {
          const next = prev.slice(1);
          next.push(level);
          return next;
        });
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    }
    setState("recording");
  }, [elapsed]);

  return {
    state,
    elapsed,
    levels,
    finalized,
    start,
    stopAndFinalize,
    discard,
    pause,
    resume,
  } as const;
}
