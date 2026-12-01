"use client";

import { useEffect, useRef, useState } from "react";

// Shared audio pill used on:
//   • StoryViewing — audio blocks inside a published lag
//   • PromptViewer — voice attached to a prompt (either the recipient
//     view from BE, or the composer's own preview using a local blob URL)
//
// Extracted from the original inline implementation in StoryViewing.tsx
// so both call sites share one visual + behavior. The `initialDuration`
// prop lets the composer seed the readout from the recording session
// so the pill doesn't flash "0:00" while the <audio> element is still
// loading metadata off a fresh blob URL.

type Props = {
  src: string;
  /** Seconds. Seed value used until <audio> metadata loads (which then
   *  overrides it with the real duration). Lets the composer avoid a
   *  "0:00" flash on freshly-recorded blobs. */
  initialDuration?: number | string | null;
  className?: string;
};

// Static waveform decoration — sine/cosine heights so the same visual
// shape renders every mount. Not a true amplitude analysis.
const WAVEFORM_HEIGHTS = Array.from({ length: 60 }, (_, i) =>
  Math.round(8 + Math.abs(Math.sin(i * 0.7) + Math.cos(i * 0.4)) * 12),
);

function normalizeDuration(d: Props["initialDuration"]): number {
  if (d == null) return 0;
  const n = typeof d === "string" ? Number(d) : d;
  if (!Number.isFinite(n) || n <= 0) return 0;
  // Values above 10 minutes are treated as milliseconds. Nobody records
  // a 10-minute voice prompt; any value that large is a unit mix-up.
  return n > 600 ? n / 1000 : n;
}

function formatSecs(s: number): string {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const whole = Math.floor(s);
  const m = Math.floor(whole / 60);
  const sec = whole % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export default function AudioPlayer({
  src,
  initialDuration,
  className,
}: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(() =>
    normalizeDuration(initialDuration),
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onEnd = () => setIsPlaying(false);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
    };
  }, []);

  // Pause and reset on src change so a stale clip doesn't keep playing
  // underneath a new one (e.g. the composer re-records between opens).
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    setIsPlaying(false);
    setCurrentTime(0);
  }, [src]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      void audio.play();
      setIsPlaying(true);
    }
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width),
    );
    audio.currentTime = ratio * duration;
  };

  const progress = duration > 0 ? currentTime / duration : 0;
  const playedBars = Math.round(progress * WAVEFORM_HEIGHTS.length);

  return (
    <div
      className={`bg-white rounded-[16px] h-[71px] px-4 flex items-center gap-3 ${className ?? ""}`}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? "Pause" : "Play"}
        className="w-[35px] h-[35px] rounded-full bg-primary-orange text-white flex items-center justify-center flex-shrink-0 hover:opacity-90 active:opacity-80 transition-opacity"
      >
        {isPlaying ? (
          <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        ) : (
          <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      <div
        role="slider"
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={duration || 0}
        aria-valuenow={currentTime}
        onClick={seek}
        className="flex-1 h-full flex items-center justify-between cursor-pointer"
      >
        {WAVEFORM_HEIGHTS.map((h, i) => (
          <div
            key={i}
            className={`w-[2px] rounded-full ${
              i < playedBars ? "bg-primary-orange" : "bg-primary-blue"
            }`}
            style={{ height: `${h}px` }}
          />
        ))}
      </div>

      <span className="font-plus-jakarta font-medium text-[16px] text-[#565656] tabular-nums flex-shrink-0">
        {formatSecs(duration)}
      </span>
    </div>
  );
}
