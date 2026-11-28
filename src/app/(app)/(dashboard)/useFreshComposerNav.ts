"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { clearAllMedia } from "../../../lib/create/media-storage";

// Shared Create-button handler for Sidebar / BottomTabBar / TabletDrawer.
// Returns an onClick that:
//   1. Wipes the local blank draft + any held media BEFORE navigating.
//   2. Fires the legacy `new-story:reset` event so a currently-mounted
//      /new-lag page can bump its own remount key.
//   3. Pushes to `/new-story?t=<now>`. The timestamp defeats Next 15's
//      router cache — each click is a unique URL so the composer tree
//      can't be revived from a prior visit. `/new-lag` threads this
//      timestamp into StoryComposer's `key` prop to force a clean mount.
export function useFreshComposerNav() {
  const router = useRouter();
  return (e: MouseEvent) => {
    e.preventDefault();
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("story-composer-draft-v1:blank");
      } catch {
        /* quota / private mode — non-fatal */
      }
      void clearAllMedia();
      window.dispatchEvent(new CustomEvent("new-story:reset"));
    }
    router.push(`/new-story?t=${Date.now()}`);
  };
}
