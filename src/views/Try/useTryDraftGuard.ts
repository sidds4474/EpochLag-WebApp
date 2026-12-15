"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "../../lib/onboarding/store";
import {
  apiCreateAnonDraft,
  apiGetAnonDraft,
} from "../../lib/onboarding/api/anonEndpoints";
import {
  setDraftToken,
  clearDraftToken,
} from "../../lib/onboarding/storage/secureTokenStore";
import { clearAnonDraftLocalState } from "../../lib/onboarding/storage/localStore";
import {
  resetAnonDraft,
  setHasDraftToken,
} from "../../lib/onboarding/store/slices/anonDraftSlice";
import {
  hydrateFromServerDraft,
  resetCreateALag,
} from "../../lib/onboarding/store/slices/createALagSlice";
import {
  screenAtResumableIndex,
  urlForScreen,
} from "../../lib/onboarding/routing/routes";
import { ApiError } from "../../lib/api/client";

// Draft guard for the /try composer. Shared with onboarding's anon-draft
// pipeline, so we must handle two states on entry:
//
//   • No prior draft → mint fresh via apiCreateAnonDraft (same path onboarding
//     uses) and proceed to ready.
//   • Prior draft exists AND user was mid-onboarding (lastStep >= 1, meaning
//     AddMemory or beyond) → prompt. Options are "continue onboarding" (route
//     back to where they left off) or "start fresh" (wipe + mint new).
//   • Prior draft exists but lastStep < 1 (only hit WhatsALag) → safe to
//     hydrate server draft silently and proceed.
//
// Returns a status + two actions the caller renders as a modal.
//
// Freshness: /try is a trial funnel, so a visitor returning in a NEW browser
// session shouldn't inherit the previous session's in-progress story. We
// track "have we visited /try in this browser session already" via
// sessionStorage (clears on tab close / browser restart) and treat the
// first mount per session as a hard reset of any prior anon-draft state
// (server draft + Redux slice + local store), then mint a fresh token.
// Subsequent mounts in the same session preserve everything so the user
// can navigate /try ↔ /try/details ↔ /try/preview without losing work.

// PHASE_A_SCREEN_INDEX = [WhatsALag, AddMemory, AddTimePlace, AddParticipants, LagPreview]
// Content composition starts at AddMemory (index 1).
const CONTENT_STARTED_INDEX = 1;

const SESSION_FRESHNESS_KEY = "try.sessionActive";

function isFirstMountInSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(SESSION_FRESHNESS_KEY) !== "1";
  } catch {
    return false;
  }
}

function markSessionActive(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_FRESHNESS_KEY, "1");
  } catch {}
}

export type TryDraftGuardStatus =
  | "loading"
  | "needs-confirmation"
  | "ready"
  | "error";

export function useTryDraftGuard() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const hydrated = useAppSelector((s) => s.anonDraft.hydrated);
  const hasDraftToken = useAppSelector((s) => s.anonDraft.hasDraftToken);
  const lastStep = useAppSelector((s) => s.anonDraft.lastStep);

  const [status, setStatus] = useState<TryDraftGuardStatus>("loading");
  const ranRef = useRef(false);

  useEffect(() => {
    if (!hydrated || ranRef.current) return;
    ranRef.current = true;

    (async () => {
      try {
        const freshSession = isFirstMountInSession();
        markSessionActive();

        if (!hasDraftToken) {
          await mintFreshDraft(dispatch);
          setStatus("ready");
          return;
        }

        if ((lastStep ?? 0) >= CONTENT_STARTED_INDEX) {
          // Mid-onboarding draft exists. Always ask the user — the choice
          // matters more than session freshness here.
          setStatus("needs-confirmation");
          return;
        }

        if (freshSession) {
          // First mount in this browser session with a stale token sitting
          // around from a previous visit (closed tab, next-day return, etc.).
          // Wipe everything + mint a fresh draft so the visitor starts clean.
          await wipeAndMint(dispatch);
          setStatus("ready");
          return;
        }

        // Same-session remount (navigating between /try pages). Hydrate
        // the server draft so a refresh mid-session picks up where the
        // user left off. Important: only apply the hydration when the
        // server payload actually has content — otherwise a race with a
        // just-finished wipeAndMint would re-pull stale draft data on
        // top of the fresh slice.
        try {
          const serverDraft = await apiGetAnonDraft();
          if (serverDraft && hasAnyContent(serverDraft)) {
            dispatch(hydrateFromServerDraft(serverDraft));
          }
          setStatus("ready");
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) {
            // Draft closed BE-side (already merged). Wipe + mint fresh.
            await wipeAndMint(dispatch);
            setStatus("ready");
          } else {
            setStatus("error");
          }
        }
      } catch {
        setStatus("error");
      }
    })();
  }, [hydrated, hasDraftToken, lastStep, dispatch]);

  async function continueInOnboarding() {
    const resumeIndex = lastStep ?? CONTENT_STARTED_INDEX;
    const screen = screenAtResumableIndex(resumeIndex);
    if (screen) router.push(urlForScreen(screen));
    else router.push("/onboarding/add-memory");
  }

  async function startFresh() {
    setStatus("loading");
    try {
      await wipeAndMint(dispatch);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }

  return { status, continueInOnboarding, startFresh } as const;
}

// Returns true if the server draft actually carries composer content.
// Used to guard the silent-hydrate branch against overwriting a fresh
// slice with the empty default of a just-minted anon draft.
function hasAnyContent(draft: {
  content?: string;
  title?: string;
  media?: unknown[];
  taggedPeople?: unknown[];
  dateOfStory?: string | null;
  location?: unknown;
}): boolean {
  if (draft.content && draft.content.trim().length > 0) return true;
  if (draft.title && draft.title.trim().length > 0) return true;
  if (Array.isArray(draft.media) && draft.media.length > 0) return true;
  if (Array.isArray(draft.taggedPeople) && draft.taggedPeople.length > 0) {
    return true;
  }
  if (draft.dateOfStory) return true;
  if (draft.location) return true;
  return false;
}

async function mintFreshDraft(
  dispatch: ReturnType<typeof useAppDispatch>
): Promise<void> {
  const { draftToken } = await apiCreateAnonDraft();
  await setDraftToken(draftToken);
  dispatch(setHasDraftToken(true));
}

async function wipeAndMint(
  dispatch: ReturnType<typeof useAppDispatch>
): Promise<void> {
  // Dispatch the Redux resets FIRST, synchronously, so any component
  // that mounts mid-wipe (e.g., user navigates from /try to /try/details
  // before the awaits below settle) sees cleared state instead of the
  // pre-wipe cover / blocks. The async IDB + local cleanup follows.
  dispatch(resetAnonDraft());
  dispatch(resetCreateALag());
  try {
    await clearDraftToken();
  } catch {}
  await clearAnonDraftLocalState();
  await mintFreshDraft(dispatch);
}
