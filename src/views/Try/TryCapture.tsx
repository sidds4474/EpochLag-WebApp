"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import TryShell from "./TryShell";
import TryDraftConflictModal from "./TryDraftConflictModal";
import TryWaveform from "./TryWaveform";
import SortableBlockRow from "./SortableBlockRow";
import { useTryDraftGuard } from "./useTryDraftGuard";
import {
  emptyTextBlock,
  isTranscriptBlock,
  makeBlockId,
  type TryBlock,
} from "./tryBlocks";

import { RecordingCircles } from "../../components/replies/RecordingCircles";
import { useAudioRecorder } from "../../components/composer/useAudioRecorder";
import { useAmplitude } from "../../components/replies/useAmplitude";
import { useLiveTranscription } from "../../components/replies/useLiveTranscription";
import { useAnonMediaUpload } from "../../lib/onboarding/upload/useAnonMediaUpload";
import { useAppDispatch, useAppSelector } from "../../lib/onboarding/store";
import {
  setTitle as setTitleAction,
  setTryBlocks,
  setMusic,
} from "../../lib/onboarding/store/slices/createALagSlice";
import { MusicPickerModal } from "../../app/(app)/(dashboard)/new-story/pickers";

type Phase = "empty" | "recording" | "paused" | "compose";

const INSPIRATION_PROMPTS = [
  "What has been the highlight of your week?",
  "What are you most excited about on the horizon?",
  "What was a favorite hobby or thing to do to pass time as a kid?",
  "What was your most memorable trip growing up?",
  "What's a memory that always makes you laugh?",
  "Do you believe in love at first sight?",
];

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function TryCapture() {
  const router = useRouter();
  const guard = useTryDraftGuard();

  const dispatch = useAppDispatch();
  const blocks = useAppSelector((s) => s.createALag.tryBlocks);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const setBlocks = useCallback(
    (updater: TryBlock[] | ((prev: TryBlock[]) => TryBlock[])) => {
      const next =
        typeof updater === "function"
          ? (updater as (p: TryBlock[]) => TryBlock[])(blocksRef.current)
          : updater;
      dispatch(setTryBlocks(next));
    },
    [dispatch]
  );
  const [phase, setPhase] = useState<Phase>(
    blocks.length > 0 ? "compose" : "empty"
  );
  const [musicModalOpen, setMusicModalOpen] = useState(false);
  const music = useAppSelector((s) => s.createALag.music);
  const [waveformLevels, setWaveformLevels] = useState<number[]>([]);
  const activeAudioIdRef = useRef<string | null>(null);

  const recorder = useAudioRecorder();
  const amplitude = useAmplitude({ active: phase === "recording" });
  const transcription = useLiveTranscription({
    active: phase === "recording",
  });
  const { startUpload } = useAnonMediaUpload();

  // Sample waveform at 60fps while recording, feeding the DOM-bar display.
  useEffect(() => {
    if (phase !== "recording") return;
    let raf = 0;
    const tick = () => {
      const level = amplitude.getLevel();
      setWaveformLevels((prev) => {
        const next = prev.length > 200 ? prev.slice(-200) : prev.slice();
        next.push(level);
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, amplitude]);

  const hasContent = blocks.length > 0;

  // ----- Recording lifecycle -----

  const beginRecording = useCallback(async () => {
    // Mint the id up front so the upload hook can reuse it when the clip
    // is finalized, but DO NOT push a placeholder block into the list —
    // the block only lands in the composer once the user taps the next
    // arrow (mirrors the authed in-app composer).
    activeAudioIdRef.current = makeBlockId("audio");
    setWaveformLevels([]);
    setPhase("recording");
    await recorder.start();
  }, [recorder]);

  const pauseRecording = useCallback(() => {
    recorder.pause();
    setPhase("paused");
  }, [recorder]);

  const resumeRecording = useCallback(() => {
    recorder.resume();
    setPhase("recording");
  }, [recorder]);

  const discardRecording = useCallback(() => {
    activeAudioIdRef.current = null;
    recorder.reset();
    setWaveformLevels([]);
    transcription.reset();
    setPhase(blocks.length > 0 ? "compose" : "empty");
  }, [recorder, transcription, blocks.length]);

  const finishRecording = useCallback(async () => {
    const id = activeAudioIdRef.current;
    if (!id) return;
    const blob = await recorder.stop();
    const previewUrl = recorder.blobUrl;
    const duration = Math.round(recorder.elapsedMs / 1000);
    const waveformSnapshot = waveformLevels.slice(-48);
    const finalTranscript = transcription.finalText.trim();

    setBlocks((prev) => {
      const next = [...prev];
      if (finalTranscript) {
        next.push({
          id: `text-stt-${Date.now()}`,
          type: "text",
          text: finalTranscript,
        });
      }
      next.push({
        id,
        type: "audio",
        previewUrl,
        waveform: waveformSnapshot,
        duration,
      });
      return next;
    });

    activeAudioIdRef.current = null;
    transcription.reset();
    setPhase("compose");

    // Fire-and-forget upload. Block's uploadedUrl updates once Cloudinary
    // accepts the file; the caller on "Preview"/"Next" waits for all
    // uploads to settle before serializing.
    if (blob) {
      void startUpload({
        file: blob,
        mimeType: blob.type || "audio/webm",
        category: "audio",
        mediaId: id,
        onDone: (res: unknown) => {
          const url = pickUploadedUrl(res);
          if (!url) return;
          setBlocks((prev) =>
            prev.map((b) =>
              b.id === id && b.type === "audio"
                ? { ...b, uploadedUrl: url }
                : b
            )
          );
        },
      });
    }
  }, [recorder, waveformLevels, transcription, startUpload, setBlocks]);

  // ----- Media tile handlers -----

  const addTextBlock = useCallback(() => {
    setBlocks((prev) => [...prev, emptyTextBlock()]);
    setPhase("compose");
  }, []);

  const addFileBlock = useCallback(
    async (file: File, kind: "image" | "video") => {
      const id = makeBlockId(kind);
      const previewUrl = URL.createObjectURL(file);
      setBlocks((prev) => [
        ...prev,
        { id, type: kind, previewUrl },
      ]);
      setPhase("compose");
      void startUpload({
        file,
        mimeType: file.type,
        category: kind,
        mediaId: id,
        onDone: (res: unknown) => {
          const url = pickUploadedUrl(res);
          if (!url) return;
          setBlocks((prev) =>
            prev.map((b) =>
              b.id === id && (b.type === "image" || b.type === "video")
                ? { ...b, uploadedUrl: url }
                : b
            )
          );
        },
      });
    },
    [startUpload]
  );

  // ----- Block mutations -----

  const updateTextBlock = useCallback((id: string, text: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id && b.type === "text" ? { ...b, text } : b))
    );
  }, []);

  const removeBlock = useCallback((id: string) => {
    setBlocks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      if (next.length === 0) setPhase("empty");
      return next;
    });
  }, []);

  // ----- DnD -----

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setBlocks((prev) => {
      const from = prev.findIndex((b) => b.id === active.id);
      const to = prev.findIndex((b) => b.id === over.id);
      if (from < 0 || to < 0) return prev;
      return arrayMove(prev, from, to);
    });
  }, []);

  const isRecordingLike = phase === "recording" || phase === "paused";
  const ringAmplitudeSource = useMemo(
    () => (isRecordingLike ? amplitude.getLevel : undefined),
    [isRecordingLike, amplitude.getLevel]
  );

  return (
    <TryShell>
      <section className="try-page try-page--capture">
        <div className="try-capture__grid">
          <div
            className={`try-capture__main try-capture__main--${
              phase === "empty" ? "empty" : "active"
            }`}
          >
            <div className="try-capture__header">
              <h1 className="try-title">Create your first story</h1>
              <p className="try-subtitle">
                Record your voice, write a few words, or add photos to bring your
                story to life. Use the inspiration prompts on the right to help
                you get started.
              </p>
              <TitleInput />
            </div>
            {music && (
              <div className="try-music-pill">
                {music.artworkUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={music.artworkUrl}
                    alt=""
                    className="try-music-pill__artwork"
                  />
                ) : (
                  <span className="try-music-pill__icon" aria-hidden>
                    <MusicIcon />
                  </span>
                )}
                <div className="try-music-pill__meta">
                  <div className="try-music-pill__track">{music.trackName}</div>
                  <div className="try-music-pill__artist">
                    {music.artistName}
                  </div>
                </div>
                <button
                  type="button"
                  className="try-music-pill__remove"
                  onClick={() => dispatch(setMusic(null))}
                  aria-label="Remove music"
                >
                  <CloseIcon />
                </button>
              </div>
            )}

            {hasContent && (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={blocks.map((b) => b.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="try-blocks">
                    {blocks.map((b) => (
                      <SortableBlockRow
                        key={b.id}
                        id={b.id}
                        disabled={b.type === "audio" && b.recording}
                      >
                        <BlockBody
                          block={b}
                          onChangeText={(t) => updateTextBlock(b.id, t)}
                          onRemove={() => removeBlock(b.id)}
                        />
                      </SortableBlockRow>
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}

            <Stage
              phase={phase}
              elapsedMs={recorder.elapsedMs}
              levels={waveformLevels}
              amplitudeSource={ringAmplitudeSource}
              onTapRing={() => {
                if (phase === "recording") pauseRecording();
                else if (phase === "paused") resumeRecording();
                else void beginRecording();
              }}
              onDiscard={discardRecording}
              onFinish={finishRecording}
              onTapText={addTextBlock}
              onPickImage={(f) => void addFileBlock(f, "image")}
              onPickVideo={(f) => void addFileBlock(f, "video")}
              onTapMusic={() => setMusicModalOpen(true)}
            />

          </div>

          <aside className="try-capture__rail" aria-label="Inspiration prompts">
            <h2 className="try-rail__title">Need Inspiration?</h2>
            <div className="try-rail__panel">
              <ul className="try-rail__list">
                {INSPIRATION_PROMPTS.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
            {hasContent && !isRecordingLike && (
              <div className="try-rail__footer">
                <button
                  type="button"
                  className="try-cta"
                  onClick={() => router.push("/try/details")}
                >
                  Next
                </button>
              </div>
            )}
          </aside>
        </div>
      </section>

      {guard.status === "needs-confirmation" && (
        <TryDraftConflictModal
          onContinueOnboarding={guard.continueInOnboarding}
          onStartFresh={guard.startFresh}
        />
      )}

      {musicModalOpen && (
        <MusicPickerModal
          onClose={() => setMusicModalOpen(false)}
          onSelect={(track) => {
            dispatch(setMusic(track));
            setMusicModalOpen(false);
          }}
        />
      )}
    </TryShell>
  );
}

// ---------- Sub-components ----------

function TitleInput() {
  const dispatch = useAppDispatch();
  const title = useAppSelector((s) => s.createALag.title);
  return (
    <input
      type="text"
      className="try-title-input"
      value={title}
      onChange={(e) => dispatch(setTitleAction(e.target.value))}
      placeholder="Title Your Story"
      aria-label="Story title"
    />
  );
}

// Unified stage: one persistent ring + one persistent icon row. The ring
// is absolutely positioned and animates (transform) between its empty
// state position (centered above icons, scale 0.7) and its active state
// position (inline between icons 2 and 3, scale 0.5). Mirrors the morph
// geometry of the authed in-app composer: 640ms cubic-bezier(0.22,1,0.36,1).
function Stage({
  phase,
  elapsedMs,
  levels,
  amplitudeSource,
  onTapRing,
  onDiscard,
  onFinish,
  onTapText,
  onPickImage,
  onPickVideo,
  onTapMusic,
}: {
  phase: Phase;
  elapsedMs: number;
  levels: number[];
  amplitudeSource?: () => number;
  onTapRing: () => void;
  onDiscard: () => void;
  onFinish: () => void;
  onTapText: () => void;
  onPickImage: (file: File) => void;
  onPickVideo: (file: File) => void;
  onTapMusic: () => void;
}) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const isRecordingLike = phase === "recording" || phase === "paused";

  return (
    <div className="try-stage" data-phase={phase}>
      {/* Figma order (19277-30740): "Recording / Paused" label on top,
          then the timer, then a single row with trash on the left,
          waveform in the middle, next arrow on the right. */}
      <div
        className="try-stage__controls"
        data-visible={isRecordingLike}
        aria-hidden={!isRecordingLike}
      >
        <div className="try-stage__label">
          {phase === "paused" ? "Paused" : "Recording"}
        </div>
        <div className="try-stage__clock">{formatClock(elapsedMs)}</div>
        <div className="try-stage__row">
          <button
            type="button"
            className="try-stage__trash"
            aria-label="Discard recording"
            onClick={onDiscard}
            tabIndex={isRecordingLike ? 0 : -1}
          >
            <TrashIcon />
          </button>
          <div className="try-stage__row-wave">
            <TryWaveform levels={levels} paused={phase === "paused"} />
          </div>
          <button
            type="button"
            className="try-stage__next"
            aria-label="Finish recording"
            onClick={onFinish}
            disabled={elapsedMs < 1000}
            tabIndex={isRecordingLike ? 0 : -1}
          >
            <ArrowRightIcon />
          </button>
        </div>
      </div>

      {/* Hint caption — top: calc(66% - 92px). Only visible in empty. */}
      <p
        className="try-stage__hint"
        data-visible={phase === "empty"}
        aria-hidden={phase !== "empty"}
      >
        Choose how you&rsquo;d like to start your story.
      </p>

      {/* Pill row anchored at stage bottom. Central slot animates 0 → 112px
          (540ms) so image/text push apart to receive the descending ring. */}
      <div className="try-stage__icons">
        <IconButton label="Video" onClick={() => videoInputRef.current?.click()}>
          <VideoIcon />
        </IconButton>
        <IconButton label="Image" onClick={() => imageInputRef.current?.click()}>
          <ImageIcon />
        </IconButton>
        <div className="try-stage__slot" aria-hidden />
        <IconButton label="Text" onClick={onTapText}>
          <TextIcon />
        </IconButton>
        <IconButton label="Music" onClick={onTapMusic}>
          <MusicIcon />
        </IconButton>
      </div>

      {/* Ring — absolute, top: 32% → calc(100% - 72px), scale 0.72 → 0.42.
          640ms cubic-bezier(0.22, 1, 0.36, 1). Mirrors AnimatedRing in
          StoryComposer.tsx:4276-4295. */}
      <div className="try-stage__ring">
        <RecordingCircles
          isRecording={phase === "recording"}
          onToggle={onTapRing}
          amplitudeSource={amplitudeSource}
          scale={1}
        />
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPickImage(f);
          e.target.value = "";
        }}
        hidden
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPickVideo(f);
          e.target.value = "";
        }}
        hidden
      />
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="try-icon-btn"
      onClick={onClick}
      aria-label={label}
    >
      {children}
    </button>
  );
}

function BlockBody({
  block,
  onChangeText,
  onRemove,
}: {
  block: TryBlock;
  onChangeText: (text: string) => void;
  onRemove: () => void;
}) {
  if (block.type === "text") {
    const isTranscript = isTranscriptBlock(block);
    return (
      <div className="try-block try-block--text">
        {isTranscript && <div className="try-block__label">Transcript</div>}
        <textarea
          className="try-block__textarea"
          value={block.text}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder={isTranscript ? "" : "Write something…"}
          rows={3}
        />
        <button
          type="button"
          className="try-block__remove"
          onClick={onRemove}
          aria-label="Remove block"
        >
          <CloseIcon />
        </button>
      </div>
    );
  }
  if (block.type === "audio") {
    const bars = block.waveform || [];
    return (
      <div className="try-block try-block--audio">
        <button type="button" className="try-block__play" aria-label="Play">
          <PlayIcon />
        </button>
        <TryWaveform
          levels={bars}
          color="#EF9849"
          maxWidth={280}
          maxBarHeight={32}
        />
        <span className="try-block__clock">
          {formatClock((block.duration || 0) * 1000)}
        </span>
        <button
          type="button"
          className="try-block__remove"
          onClick={onRemove}
          aria-label="Remove block"
        >
          <CloseIcon />
        </button>
      </div>
    );
  }
  return (
    <div className="try-block try-block--media">
      {block.previewUrl ? (
        block.type === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={block.previewUrl} alt="" className="try-block__media" />
        ) : (
          <video
            src={block.previewUrl}
            controls
            playsInline
            className="try-block__media"
          />
        )
      ) : (
        <div className="try-block__media-skeleton" />
      )}
      <button
        type="button"
        className="try-block__remove"
        onClick={onRemove}
        aria-label="Remove block"
      >
        <CloseIcon />
      </button>
    </div>
  );
}

// ---------- Icons (inline SVG) ----------

function VideoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#232323" strokeWidth="1.6">
      <rect x="2" y="6" width="14" height="12" rx="2" />
      <path d="M22 8l-6 4 6 4V8z" />
    </svg>
  );
}
function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#232323" strokeWidth="1.6">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}
function TextIcon() {
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="black" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5625 7.99291V4.56738H22.832V7.99291" />
      <path d="M10.2734 22.8369H17.1245" />
      <path d="M13.7031 4.56738V22.8368" />
    </svg>
  );
}
function MusicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#232323" strokeWidth="1.6">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#D95F3B" strokeWidth="1.8">
      <path d="M4 7h16" />
      <path d="M9 7V4h6v3" />
      <path d="M6 7l1 13h10l1-13" />
    </svg>
  );
}
function ArrowRightIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#232323" strokeWidth="1.8">
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
}
function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="#EF9849">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    >
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </svg>
  );
}

// ---------- Upload helpers ----------

function pickUploadedUrl(res: unknown): string | null {
  if (res && typeof res === "object") {
    const r = res as { secure_url?: string; url?: string };
    return r.secure_url || r.url || null;
  }
  return null;
}
