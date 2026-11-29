"use client";

// PromptViewer (ThreadDetail) — prompt-centric hub.
// Shows the question + list of responders. Rows route INTO the lag viewer at
// /thread/:tid/story/:sid. If the thread has no prompt (story-only thread),
// this page redirects to the first story so no broken-hero state renders.

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { fetchThread } from "../../../../../lib/interactions/api";
import { fetchDockingCard, fetchUserCard } from "../../../../../lib/home/api";
import { ApiError } from "../../../../../lib/api/client";
import type { ThreadResponse, UserCard } from "../../../../../types/home";
import PromptViewer from "../../../../../views/Thread/PromptViewer";
import { useAuth } from "../../../../../lib/auth/AuthProvider";
import { threadHasRealPrompt } from "../../../../../views/Thread/threadPrompt";

type State =
  | { kind: "loading" }
  | { kind: "ready"; data: ThreadResponse; isDockingCard: boolean }
  | { kind: "error"; message: string };

function userCardToThread(card: UserCard): ThreadResponse {
  const participants = (card.shareWith ?? []).map((u) => ({
    _id: u._id,
    firstName: u.firstName,
    lastName: u.lastName,
    profilePicture: u.profilePicture,
    role: "recipient" as const,
  }));
  return {
    thread: {
      _id: card._id,
      prompt: {
        _id: card._id,
        content: card.content,
        title: card.title,
        imageUrl: card.imageUrl,
        isTitleAvailable: card.isTitleAvailable,
        note: card.note,
        author: card.author,
      },
      participants,
    },
    stories: [],
    isBookmarked: card.isBookmarked ?? false,
  };
}

// Docking-station card → synthetic ThreadResponse. The card is a TEMPLATE
// with no participants and no responders, so the resulting thread is
// intentionally empty. PromptViewer reads `isDockingCard` from the state and
// hides the responders list + swaps the CTA for Send.
function dockingCardToThread(cardId: string, card: {
  title?: string;
  message?: string;
  imagePath?: string | null;
}): ThreadResponse {
  return {
    thread: {
      _id: cardId,
      prompt: {
        _id: cardId,
        content: card.message || card.title || "",
        title: card.title || null,
        imageUrl: card.imagePath || null,
        isTitleAvailable: Boolean(card.title),
        note: null,
        author: null,
      },
      participants: [],
    },
    stories: [],
    isBookmarked: false,
  };
}


export default function PromptViewerPage() {
  const router = useRouter();
  const params = useParams<{ threadId: string }>();
  const searchParams = useSearchParams();
  const threadId = params?.threadId ?? "";
  // The notification router adds ?from=docking so we know up front this is
  // an inspo template (no author, no participants, Send-only CTA). Without
  // this hint the fetchThread call would succeed with a synthetic empty
  // thread and we'd render the "Someone sent the prompt" chrome.
  const fromDocking = searchParams?.get("from") === "docking";
  const { user } = useAuth();

  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!threadId) return;
    let cancelled = false;
    setState({ kind: "loading" });

    if (fromDocking) {
      // Inspo-card notifications carry an id that may resolve as either a
      // docking template (card_of_the_day / challenge / announcement) or an
      // already-materialized user-card (moments and birthdays, which BE
      // generates per-user without a docking-station row). Try the docking
      // endpoint first; fall back to the user-card fetch so moment/birthday
      // inspo rows still render in docking mode.
      (async () => {
        try {
          const dock = await fetchDockingCard(threadId);
          if (cancelled) return;
          if (dock) {
            setState({
              kind: "ready",
              data: dockingCardToThread(threadId, {
                title: dock.title,
                message: dock.message,
                imagePath: dock.imagePath,
              }),
              isDockingCard: true,
            });
            return;
          }
        } catch {
          /* fall through */
        }
        try {
          const card = await fetchUserCard(threadId);
          if (cancelled) return;
          setState({
            kind: "ready",
            data: userCardToThread(card),
            // Still render in docking mode — the notification was an inspo
            // card, so the Epoch Lag header + Send-only CTA apply even
            // though we fetched a user-card.
            isDockingCard: true,
          });
          return;
        } catch {
          /* fall through */
        }
        if (!cancelled)
          setState({
            kind: "error",
            message: "This prompt is no longer available.",
          });
      })();
      return () => {
        cancelled = true;
      };
    }

    fetchThread(threadId)
      .then(({ data }) => {
        if (cancelled) return;
        // Story-only thread → bounce to the first story so the lag viewer
        // handles rendering. No prompt hero to render here.
        if (!threadHasRealPrompt(data) && data.stories.length > 0) {
          router.replace(`/thread/${threadId}/story/${data.stories[0]._id}`);
          return;
        }
        setState({ kind: "ready", data, isDockingCard: false });
      })
      .catch(async (threadErr: unknown) => {
        if (cancelled) return;
        // Conversations "askedYou" rows pass a user-card id (not a thread id)
        // because the prompt hasn't been answered yet — no thread exists. Fall
        // back to GET /api/user-card/:id and render a prompt-only hub.
        try {
          const card = await fetchUserCard(threadId);
          if (cancelled) return;
          setState({
            kind: "ready",
            data: userCardToThread(card),
            isDockingCard: false,
          });
          return;
        } catch {
          /* fall through to docking-card lookup */
        }

        // Docking-station cards are INSPO TEMPLATES — they don't exist as
        // threads or user-cards until the viewer interacts with them, so a
        // notification tap arrives here with an id neither of the previous
        // calls can resolve. Enrich from the docking endpoint and render in
        // "docking mode" so Send materializes a real user-card on submit.
        try {
          const dock = await fetchDockingCard(threadId);
          if (cancelled) return;
          if (dock) {
            setState({
              kind: "ready",
              data: dockingCardToThread(threadId, {
                title: dock.title,
                message: dock.message,
                imagePath: dock.imagePath,
              }),
              isDockingCard: true,
            });
            return;
          }
        } catch {
          /* no-op */
        }

        if (cancelled) return;
        // When the thread call was a 403, the viewer simply isn't on the
        // thread — the user-card 404 message ("Card not found") is a
        // misleading surface. Prefer the access-denied wording in that case.
        const message =
          threadErr instanceof ApiError && threadErr.status === 403
            ? "You don't have access to this thread."
            : threadErr instanceof Error
              ? threadErr.message
              : "Couldn't load this thread";
        setState({ kind: "error", message });
      });

    return () => {
      cancelled = true;
    };
  }, [threadId, router, fromDocking]);

  return (
    <div className="min-h-full flex flex-col bg-[#F3F1EB]">
      <div className="flex-1 min-h-0 flex flex-col relative">
        {state.kind === "loading" ? (
          <div className="flex-1 flex items-center justify-center px-[24px] py-[24px]">
            <div className="w-[28px] h-[28px] border-[3px] border-primary-blue/20 border-t-primary-blue rounded-full animate-spin" />
          </div>
        ) : state.kind === "error" ? (
          <div className="flex-1 flex items-center justify-center px-[24px] py-[24px]">
            <p className="font-montserrat text-primary-blue/60 text-[14px] text-center max-w-[360px]">
              {state.message}
            </p>
          </div>
        ) : (
          <PromptViewer
            data={state.data}
            isDockingCard={state.isDockingCard}
            currentUserId={user?._id ?? null}
          />
        )}
      </div>
    </div>
  );
}
