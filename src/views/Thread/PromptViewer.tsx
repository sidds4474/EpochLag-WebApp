"use client";

// PromptViewer — prompt-centric hub. Renders:
//   - back arrow
//   - author row + "Read note" pill (inert for v1)
//   - serif prompt title
//   - polaroid cover (left on desktop, top on mobile)
//   - responders list (right on desktop, below polaroid on mobile)
//   - "+ Answer this question" CTA
//
// Rows route INTO the lag viewer at /thread/:tid/story/:sid. Multi-story
// expansion, 3-dot menu, read-note popover, meta chips, inspo variant and
// prompt-voice-pill are deferred to follow-up passes.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import Avatar from "../../components/Avatar";
import AudioPlayer from "../../components/audio/AudioPlayer";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MicIcon,
  SendIcon,
} from "../../app/(app)/(dashboard)/icons";
import SendToDrawer from "../../components/share/SendToDrawer";
import { createAndShareFromDockingCard } from "../../lib/create/api";
import { fetchUserCard, seedUserCard } from "../../lib/home/api";
import { ApiError } from "../../lib/api/client";
import type {
  Story,
  StoryAuthor,
  ThreadParticipant,
  ThreadPromptAuthor,
  ThreadResponse,
} from "../../types/home";

type Props = {
  data: ThreadResponse;
  // When true the prompt is a docking-station TEMPLATE (not yet a user-card
  // or a real thread). The viewer hides the responders list and swaps the
  // "Answer this question" CTA for a Send pill that materializes the card
  // on submit. See src/app/(app)/(dashboard)/thread/[threadId]/page.tsx.
  isDockingCard?: boolean;
  // Used to decide whether to show the "Answer this question" CTA. If the
  // current user is already in the responders list, they've answered —
  // the button is hidden. New prompts and other viewers still see it.
  currentUserId?: string | null;
  // Read-only preview mode — used by the prompt composer to show the
  // user exactly what the recipient will see. Hides the back arrow,
  // the responders list, the unanswered-participants list, and the
  // "Answer this question" CTA so nothing in the preview feels
  // interactive.
  preview?: boolean;
};

type Responder = {
  key: string;
  author: StoryAuthor;
  stories: Story[];
  latest: Story | null;
};

export default function PromptViewer({
  data,
  isDockingCard = false,
  currentUserId = null,
  preview = false,
}: Props) {
  const router = useRouter();
  const { thread, stories } = data;
  const prompt = thread.prompt;

  const promptAuthor =
    prompt?.author ??
    (thread.participants ?? []).find((p) => p.role === "author") ??
    null;
  const promptAuthorName = fullName(promptAuthor);
  const promptTitle = (prompt?.content || prompt?.title || "").trim();
  const promptCover = prompt?.imageUrl || null;

  // BE truncates `voice` (and a few other fields) from the nested
  // prompt in /api/stories/thread/:id for payload size. Mobile parity:
  // fire a secondary GET /api/user-card/:promptId and merge voice +
  // note + dateOfStory + location into the hero. We only track voice
  // in state for now — the other three are the next-pass follow-up.
  const [enrichedVoice, setEnrichedVoice] = useState<
    { url: string; duration?: number | string | null } | null
  >(null);
  useEffect(() => {
    // Preview mode synthesizes a prompt locally (_id = "preview") and
    // doesn't correspond to a real user-card — skip the enrichment.
    if (preview) return;
    const promptId = prompt?._id;
    if (!promptId) return;
    let cancelled = false;
    (async () => {
      try {
        const card = await fetchUserCard(promptId);
        if (cancelled) return;
        if (card.voice && card.voice.url) {
          setEnrichedVoice({
            url: card.voice.url,
            duration: card.voice.duration ?? null,
          });
        }
      } catch {
        // Non-fatal — thread still renders without voice. BE returns
        // 404 for docking-station cards; that's expected, not an error.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [preview, prompt?._id]);

  const promptVoiceUrl = enrichedVoice?.url ?? prompt?.voice?.url ?? null;
  const promptVoiceDuration =
    enrichedVoice?.duration ?? prompt?.voice?.duration ?? null;
  const hasNote = Boolean(prompt?.note && prompt.note.trim());
  const noteAuthorFirst = (promptAuthorName || "").split(" ")[0] || "Note";
  // Read-note popover — matches ThreadViewer's pattern: toggle on click,
  // dismiss on outside-click. The pill anchors the popover, so wrap the
  // button in a positioned container tracked by this ref.
  const [notePopoverOpen, setNotePopoverOpen] = useState(false);
  const notePopoverRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!notePopoverOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (!notePopoverRef.current?.contains(e.target as Node)) {
        setNotePopoverOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [notePopoverOpen]);

  const responders = useMemo(() => groupResponders(stories), [stories]);
  // Hide the "Answer this question" CTA once the current user is in the
  // responders list — they've already posted to this thread and the
  // button would just re-open the composer for a second answer.
  const currentUserHasAnswered = useMemo(
    () =>
      !!currentUserId &&
      responders.some((r) => r.author?._id === currentUserId),
    [responders, currentUserId],
  );
  const unanswered = useMemo(
    () =>
      unansweredParticipants(
        thread.participants ?? [],
        responders.map((r) => r.key),
        promptAuthor?._id,
      ),
    [thread.participants, responders, promptAuthor?._id],
  );
  const answerHref = useMemo(() => {
    const promptId = prompt?._id || "";
    return promptId ? `/reply/${promptId}` : "/new-story";
  }, [prompt?._id]);

  const [shareOpen, setShareOpen] = useState(false);

  // Answer-it in docking mode routes through /new-lag (the Inspiration
  // composer) instead of /reply. We seed a synthetic UserCard so the
  // destination hydrates the prompt synchronously — same pattern as the
  // Inspiration carousel's handleAnswer.
  function handleAnswerDocking() {
    const cardId = prompt?._id || "";
    if (!cardId) return;
    const now = new Date().toISOString();
    seedUserCard({
      _id: cardId,
      type: "WHITE",
      content: prompt?.content ?? null,
      title: prompt?.title ?? null,
      isTitleAvailable: Boolean(prompt?.title),
      imageUrl: prompt?.imageUrl ?? null,
      isBookmarked: false,
      author: null,
      birthdayDetails: null,
      note: null,
      tags: [],
      storyThread: null,
      cardType: "INSPO",
      createdAt: now,
      updatedAt: now,
    });
    router.push(`/new-lag?promptId=${encodeURIComponent(cardId)}`);
  }

  async function handleDockingShareSend(
    userIds: string[],
    groupIds: string[],
    note: string,
  ) {
    const cardId = prompt?._id || "";
    if (!cardId) return;
    try {
      await createAndShareFromDockingCard({
        cardId,
        content: prompt?.content || prompt?.title || "",
        type: "WHITE",
        imageUrl: prompt?.imageUrl ?? null,
        tags: [],
        shareWith: userIds,
        groupIds,
        sendSeparately: false,
        note,
        privateCard: false,
      });
      toast.success("Prompt sent");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not share. Please try again.";
      throw new Error(message);
    }
  }

  return (
    <div className="mx-auto max-w-[1100px] px-[16px] sm:px-[24px] md:px-[40px] pt-[16px] md:pt-[20px] pb-[48px] md:pb-[64px]">
      {/* Back — suppressed in preview mode; the composer owns its own
          header + Back button for the phase swap. */}
      {!preview && (
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="cursor-pointer w-[32px] h-[32px] rounded-full bg-white shadow-sm border border-black/5 flex items-center justify-center text-[#2C2C2C] hover:bg-black/[0.03] transition-colors"
        >
          <ChevronLeftIcon width={18} height={18} />
        </button>
      )}

      {/* Author row — swaps to an "Epoch Lag" badge for docking templates
          since there's no human author. */}
      <div className="mt-[24px] md:mt-[32px] flex items-center justify-between gap-[16px]">
        <div className="flex items-center gap-[12px] min-w-0">
          {isDockingCard ? (
            <EpochMark size={44} />
          ) : (
            <Avatar user={promptAuthor ?? undefined} size={44} />
          )}
          <div className="leading-tight min-w-0">
            <p className="font-montserrat font-semibold text-[#2C2C2C] text-[15px] md:text-[16px] truncate">
              {isDockingCard ? "Send the prompt" : promptAuthorName || "Someone"}
            </p>
            {!isDockingCard && (
              <p className="font-montserrat text-[#848484] text-[12px] md:text-[13px]">
                Sent the prompt
              </p>
            )}
          </div>
        </div>
        {hasNote && !isDockingCard && (
          <div className="relative shrink-0" ref={notePopoverRef}>
            <button
              type="button"
              aria-expanded={notePopoverOpen}
              onClick={() => setNotePopoverOpen((v) => !v)}
              className="cursor-pointer inline-flex items-center gap-[6px] rounded-full border border-[#092E4A]/30 text-[#2C2C2C] px-[16px] py-[8px] font-montserrat text-[13px] md:text-[14px] hover:bg-black/[0.03] transition-colors"
            >
              Read note
            </button>
            {notePopoverOpen && (
              <div className="absolute top-full right-0 mt-[10px] z-30 w-[280px] rounded-[16px] bg-white shadow-[0_8px_28px_rgba(0,0,0,0.12)] border border-black/[0.06] p-[14px]">
                <div className="font-montserrat font-semibold text-[#2C2C2C] text-[14px] mb-[6px]">
                  {noteAuthorFirst}&apos;s note
                </div>
                <div className="font-montserrat text-[#2C2C2C] text-[13px] leading-[18px] whitespace-pre-wrap">
                  {prompt?.note}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-[20px] border-t border-[#C9C9C9]/70" />

      {/* Serif title */}
      {promptTitle && (
        <h1 className="mt-[24px] md:mt-[28px] font-ivy font-normal text-[#2C2C2C] text-[28px] sm:text-[32px] md:text-[36px] leading-[1.15] max-w-[640px]">
          {promptTitle}
        </h1>
      )}

      {/* Voice pill — mobile parity. Renders between the title and the
          cover so voice-only prompts (no title) still get a playable
          surface. Source works for both the sender's preview (local
          blob URL staged by AskComposer) and the recipient view
          (Cloudinary URL supplied by BE as prompt.voice.url). */}
      {promptVoiceUrl && (
        <div className="mt-[20px] md:mt-[24px] max-w-[460px]">
          <AudioPlayer
            src={promptVoiceUrl}
            initialDuration={promptVoiceDuration}
          />
        </div>
      )}

      {/* Two-column grid at md+: polaroid left, responders right */}
      <div className="mt-[24px] md:mt-[32px] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-[32px] md:gap-[48px] items-start">
        {/* Polaroid cover */}
        <div className="flex justify-center md:justify-start">
          <Polaroid src={promptCover} />
        </div>

        {/* Responders column (hidden for docking templates — no one has
            answered an inspo card yet by definition). */}
        <div className="min-w-0">
          {!isDockingCard && !preview && (
            <>
              <ul>
                {responders.map((r, i) => (
                  <ResponderRow
                    key={r.key}
                    responder={r}
                    threadId={thread._id}
                    isLast={
                      i === responders.length - 1 && unanswered.length === 0
                    }
                  />
                ))}
                {unanswered.map((p, i) => (
                  <UnansweredRow
                    key={p._id}
                    person={p}
                    isLast={i === unanswered.length - 1}
                  />
                ))}
              </ul>

              {responders.length === 0 && unanswered.length === 0 && (
                <p className="font-montserrat text-[#848484] text-[14px] py-[16px]">
                  No responses yet.
                </p>
              )}
            </>
          )}

          {preview ? null : isDockingCard ? (
            <div className="mt-[8px] flex flex-col items-stretch gap-[10px]">
              <button
                type="button"
                onClick={handleAnswerDocking}
                className="cursor-pointer w-full h-[46px] rounded-full bg-primary-orange text-white font-montserrat font-semibold text-[15px] inline-flex items-center justify-center gap-[8px] hover:opacity-90 transition-opacity"
              >
                <MicIcon width={16} height={16} />
                Answer it
              </button>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="cursor-pointer w-full h-[46px] rounded-full border-[1.5px] border-[#2c2c2c] text-[#232323] font-montserrat font-medium text-[15px] inline-flex items-center justify-center gap-[8px] hover:bg-black/[0.03] transition-colors"
              >
                <SendIcon width={16} height={16} />
                Send it
              </button>
            </div>
          ) : (
            !currentUserHasAnswered && (
              <div className="mt-[20px]">
                <Link
                  href={answerHref}
                  className="w-full inline-flex items-center justify-center gap-[8px] bg-primary-orange text-white rounded-full px-[20px] py-[14px] font-montserrat text-[15px] md:text-[16px] hover:opacity-90 transition-opacity"
                >
                  <span className="text-[18px] leading-none">+</span>
                  Answer this question
                </Link>
              </div>
            )
          )}
        </div>
      </div>

      {isDockingCard && (
        <SendToDrawer
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          onSend={handleDockingShareSend}
          shareContext="prompt"
          showMessageInput
          shareTarget={
            prompt?._id ? { kind: "prompt", id: prompt._id } : undefined
          }
        />
      )}
    </div>
  );
}

function ResponderRow({
  responder,
  threadId,
  isLast,
}: {
  responder: Responder;
  threadId: string;
  isLast: boolean;
}) {
  const { author, latest } = responder;
  const name = fullName(author) || "Someone";
  const date = formatDate(latest?.createdAt);
  const isVoice = latest ? isVoiceStory(latest) : false;
  const cta = isVoice ? "Listen Now" : "Read Story";

  const content = (
    <div
      className={`flex items-center gap-[12px] py-[14px] ${!isLast ? "border-b border-[#C9C9C9]/60" : ""}`}
    >
      <Avatar user={author} size={36} />
      <div className="flex-1 min-w-0 leading-tight">
        <p className="font-ivy text-[#2C2C2C] text-[15px] md:text-[16px] truncate">
          {name}
        </p>
        {date && (
          <p className="font-montserrat text-[#848484] text-[12px]">{date}</p>
        )}
      </div>
      {latest && (
        <span className="shrink-0 inline-flex items-center gap-[4px] font-montserrat text-[#2C2C2C] text-[13px]">
          {cta}
          <ChevronRightIcon width={16} height={16} />
        </span>
      )}
    </div>
  );

  if (!latest) {
    return <li>{content}</li>;
  }
  return (
    <li>
      <Link
        href={`/thread/${threadId}/story/${latest._id}`}
        className="block hover:bg-black/[0.02] transition-colors rounded-[4px]"
      >
        {content}
      </Link>
    </li>
  );
}

function UnansweredRow({
  person,
  isLast,
}: {
  person: ThreadParticipant;
  isLast: boolean;
}) {
  const name = fullName(person) || "Someone";
  return (
    <li>
      <div
        className={`flex items-center gap-[12px] py-[14px] ${!isLast ? "border-b border-[#C9C9C9]/60" : ""}`}
      >
        <Avatar user={person} size={36} />
        <div className="flex-1 min-w-0 leading-tight">
          <p className="font-ivy text-[#2C2C2C] text-[15px] md:text-[16px] truncate">
            {name}
          </p>
        </div>
      </div>
    </li>
  );
}

function Polaroid({ src }: { src: string | null }) {
  if (!src) {
    return (
      <div className="bg-white shadow-[0_12px_28px_rgba(0,0,0,0.18)] p-[12px] pb-[18px] md:p-[14px] md:pb-[22px] w-full max-w-[380px] md:max-w-[440px] rotate-[-1.2deg]">
        <div className="aspect-square bg-black/5" />
      </div>
    );
  }
  return (
    <div className="bg-white shadow-[0_12px_28px_rgba(0,0,0,0.18)] p-[12px] pb-[18px] md:p-[14px] md:pb-[22px] w-full max-w-[380px] md:max-w-[440px] rotate-[-1.2deg]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="w-full aspect-square object-cover block"
      />
    </div>
  );
}

function fullName(
  a: StoryAuthor | ThreadPromptAuthor | null | undefined,
): string {
  if (!a) return "";
  return [a.firstName, a.lastName].filter(Boolean).join(" ").trim();
}

function groupResponders(stories: Story[]): Responder[] {
  const map = new Map<string, Responder>();
  for (const s of stories) {
    const a = s.author;
    if (!a?._id) continue;
    const existing = map.get(a._id);
    if (existing) {
      existing.stories.push(s);
    } else {
      map.set(a._id, {
        key: a._id,
        author: a,
        stories: [s],
        latest: null,
      });
    }
  }
  for (const r of map.values()) {
    r.stories.sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime()
    );
    r.latest = r.stories[0] ?? null;
  }
  return Array.from(map.values()).sort((a, b) => {
    const at = new Date(a.latest?.createdAt || 0).getTime();
    const bt = new Date(b.latest?.createdAt || 0).getTime();
    return bt - at;
  });
}

function unansweredParticipants(
  participants: ThreadParticipant[],
  respondedIds: string[],
  promptAuthorId: string | undefined,
): ThreadParticipant[] {
  const responded = new Set(respondedIds);
  // Dedupe by _id — BE occasionally ships the same user twice when the
  // participants array is merged from multiple source rows, which produced a
  // React duplicate-key warning on the list render.
  const seen = new Set<string>();
  const out: ThreadParticipant[] = [];
  for (const p of participants) {
    if (!p._id || p._id === promptAuthorId) continue;
    if (responded.has(p._id)) continue;
    if (seen.has(p._id)) continue;
    seen.add(p._id);
    out.push(p);
  }
  return out;
}

function isVoiceStory(s: Story): boolean {
  const content = s.content || "";
  if (/<audio\b/i.test(content) && !/<text\b|<image\b|<video\b/i.test(content)) {
    return true;
  }
  const media = s.media || [];
  if (media.length > 0 && media.every((m) => m.type === "audio")) {
    return true;
  }
  return false;
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Concentric Epoch Lag mark — mirrors src/assets/svg/Logo.svg at a scalable
// size. Used as the author-row avatar when the prompt is a docking card.
function EpochMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M11.6435 23.3376C18.074 23.3376 23.2869 18.1133 23.2869 11.6688C23.2869 5.22431 18.074 0 11.6435 0C5.21296 0 0 5.22431 0 11.6688C0 18.1133 5.21296 23.3376 11.6435 23.3376Z"
        fill="#FCD6A5"
      />
      <path
        d="M11.6434 19.835C16.1438 19.835 19.7921 16.1788 19.7921 11.6685C19.7921 7.15833 16.1438 3.50208 11.6434 3.50208C7.14294 3.50208 3.49463 7.15833 3.49463 11.6685C3.49463 16.1788 7.14294 19.835 11.6434 19.835Z"
        fill="#EF9849"
      />
      <path
        d="M11.6436 16.4481C14.2773 16.4481 16.4123 14.3084 16.4123 11.669C16.4123 9.02966 14.2773 6.89001 11.6436 6.89001C9.00999 6.89001 6.875 9.02966 6.875 11.669C6.875 14.3084 9.00999 16.4481 11.6436 16.4481Z"
        fill="#D95F3B"
      />
    </svg>
  );
}
