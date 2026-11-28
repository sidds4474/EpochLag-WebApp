"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { clearAllMedia } from "../../../../lib/create/media-storage";
import StoryComposer from "../new-story/StoryComposer";

// Keep in sync with draftKeyFor in StoryComposer.tsx.
function draftKeyFor(
  promptId?: string | null,
  albumId?: string | null
): string {
  if (promptId) return `story-composer-draft-v1:prompt:${promptId}`;
  if (albumId) return `story-composer-draft-v1:album:${albumId}`;
  return "story-composer-draft-v1:blank";
}

export default function NewLagPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const promptId = searchParams.get("promptId");
  const draftId = searchParams.get("draftId");
  const source = searchParams.get("source");
  const dailyDate = searchParams.get("dailyDate");
  const dailySource = source === "daily";
  // Optional caller-supplied return path. Only accept in-app absolute paths
  // (leading "/") to avoid becoming an open redirect through the composer.
  const rawReturnTo = searchParams.get("returnTo");
  const returnTo =
    rawReturnTo && rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//")
      ? rawReturnTo
      : null;
  // Timestamp from useFreshComposerNav — different `t` per Create click.
  // Threaded into the composer key so each cross-route re-entry force-mounts
  // a fresh composer (Next 15's router cache would otherwise revive the
  // previous tree, bypassing useMemo-based draft hydration).
  const freshT = searchParams.get("t");

  // Next 15's router cache keeps the composer's component tree mounted across
  // navigations within the dashboard, so useMemo-based draft hydration doesn't
  // re-run when the user re-enters the composer via Sidebar → Create → Tell.
  // The result is a stale display — the composer shows whatever React held in
  // memory from the previous visit rather than the latest localStorage draft.
  // The sidebar fires "new-story:reset" every time the user clicks Create;
  // bumping this key on that event forces a fresh StoryComposer mount which
  // re-reads localStorage from scratch.
  const [composerKey, setComposerKey] = useState(0);
  useEffect(() => {
    const onReset = () => {
      // Mobile parity: the Sidebar Create button means "start a new Lag".
      // Nuke the local draft + any persisted media so the next composer
      // mount starts empty. The server-side draft (if any) still lives in
      // Studio → Drafts for the user to resume.
      try {
        window.localStorage.removeItem(draftKeyFor(promptId, albumId));
      } catch {
        /* quota / private mode — non-fatal */
      }
      void clearAllMedia();
      setComposerKey((k) => k + 1);
    };
    window.addEventListener("new-story:reset", onReset);
    return () => window.removeEventListener("new-story:reset", onReset);
  }, [promptId, albumId]);

  return (
    <StoryComposer
      key={`${composerKey}:${freshT ?? ""}`}
      albumId={albumId}
      promptId={promptId}
      draftId={draftId}
      dailySource={dailySource}
      dailyDate={dailyDate}
      onBack={() => {
        // router.replace (not push) so the composer entry is dropped from
        // the back stack when the user explicitly leaves. Without this,
        // Browser Back from the destination rewinds back into the
        // composer, and the composer's own Back rewinds forward again —
        // trapping the user in a loop between the composer and the
        // destination (hit first on the Daily Lag flow).
        //
        // `returnTo` wins when the caller supplied one (e.g. the Circle
        // relationship / group rotator's Answer it button). Otherwise fall
        // back to the per-source defaults.
        if (returnTo) router.replace(returnTo);
        else if (dailySource) router.replace("/my-days");
        else if (draftId) router.replace("/studio?tab=draft");
        else if (promptId) router.replace("/inspiration");
        else if (albumId) router.replace(`/albums/${albumId}`);
        // Plain Create (center "+" → /new-story → /new-lag with no params)
        // used to drop the user on "/" which is the marketing landing page.
        // Keep signed-in users inside the app by landing them on Home.
        else router.replace("/home");
      }}
    />
  );
}
