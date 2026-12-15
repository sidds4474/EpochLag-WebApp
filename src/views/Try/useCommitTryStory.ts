"use client";

import { useCallback, useRef, useState } from "react";
import { useAppDispatch, useAppSelector } from "../../lib/onboarding/store";
import {
  setTextBody as setTextBodyAction,
  type TryBlock,
} from "../../lib/onboarding/store/slices/createALagSlice";
import { apiSaveAnonDraft } from "../../lib/onboarding/api/anonEndpoints";
import { serializeBlocksToContent } from "../../lib/create/content";
import { tryBlocksToStoryBlocks } from "./tryBlocks";

// Final commit before handing off to /onboarding/create-account.
//
// 1. Waits for any in-flight anon uploads to settle so every media block
//    has an uploadedUrl (Cloudinary secure_url).
// 2. Serializes the ordered block list to the pseudo-XML content string
//    the authed in-app composer produces (see src/lib/create/content.ts) —
//    the merge pipeline hands this to BE verbatim, and ThreadViewer
//    already knows how to render it back as ordered blocks.
// 3. Persists title / content / date / location / taggedPeople to the BE
//    draft so the merge endpoint has everything to attach.

const UPLOAD_SETTLE_TIMEOUT_MS = 30_000;
const UPLOAD_POLL_INTERVAL_MS = 300;

export function useCommitTryStory() {
  const dispatch = useAppDispatch();
  const title = useAppSelector((s) => s.createALag.title);
  const date = useAppSelector((s) => s.createALag.date);
  const location = useAppSelector((s) => s.createALag.location);
  const participants = useAppSelector((s) => s.createALag.participants);
  const blocksFromStore = useAppSelector((s) => s.createALag.tryBlocks);
  const blocksRef = useRef(blocksFromStore);
  blocksRef.current = blocksFromStore;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const commit = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await waitForUploads(() => blocksRef.current);
      const content = serializeBlocksToContent(
        tryBlocksToStoryBlocks(blocksRef.current)
      );
      dispatch(setTextBodyAction(content));
      await apiSaveAnonDraft({
        title: title || undefined,
        content,
        dateOfStory: date,
        location,
        taggedPeople: participants.map((p) => ({
          name: p.name,
          relationshipSlug: p.relationship,
        })),
      });
      // Session marker drops so a later /try revisit (e.g. the user bails
      // on create-account and comes back) starts from a clean composer
      // instead of re-hydrating this just-committed draft.
      try {
        window.sessionStorage.removeItem("try.sessionActive");
      } catch {}
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Couldn't save your story just now."
      );
      return false;
    } finally {
      setBusy(false);
    }
  }, [dispatch, title, date, location, participants]);

  return { commit, busy, error } as const;
}

// Poll live block list until every media block has uploadedUrl or we hit
// the timeout. Takes a getter so we always observe the current redux state.
async function waitForUploads(
  getBlocks: () => TryBlock[]
): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < UPLOAD_SETTLE_TIMEOUT_MS) {
    const mediaBlocks = getBlocks().filter(
      (b) => b.type === "image" || b.type === "video" || b.type === "audio"
    );
    if (mediaBlocks.length === 0) return;
    const pending = mediaBlocks.some((b) => {
      if (b.type === "text") return false;
      return !b.uploadedUrl;
    });
    if (!pending) return;
    await new Promise((r) => setTimeout(r, UPLOAD_POLL_INTERVAL_MS));
  }
  throw new Error(
    "Some media is still uploading. Please wait a moment and try again."
  );
}
