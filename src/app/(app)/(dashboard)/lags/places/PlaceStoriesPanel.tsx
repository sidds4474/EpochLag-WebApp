"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  cityFor,
  countryCodeFor,
  fetchPlaceStories,
  type PlaceLocation,
  type ResolvedCoords,
} from "../../../../../lib/library/places";
import type { LibraryThread } from "../../../../../lib/library/api";
import PlacePanelStoryRow from "./PlacePanelStoryRow";

// Panel body — remounts fresh when placeId changes (see spec §7). Keyed by
// parent via `place` identity to guarantee no state bleed across taps.
function PanelBody({
  place,
  resolved,
}: {
  place: PlaceLocation;
  resolved: Record<string, ResolvedCoords>;
}) {
  const [threads, setThreads] = useState<LibraryThread[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadNext = useCallback(async () => {
    if (!hasMore || loading) return;
    setLoading(true);
    try {
      const res = await fetchPlaceStories(place, page);
      const fresh: LibraryThread[] = [];
      for (const t of res.threads) {
        if (t._id && !seenIdsRef.current.has(t._id)) {
          seenIdsRef.current.add(t._id);
          fresh.push(t);
        }
      }
      setThreads((prev) => [...prev, ...fresh]);
      setHasMore(res.hasMore);
      setPage(res.nextPage);
    } catch {
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [place, page, hasMore, loading]);

  useEffect(() => {
    loadNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) loadNext();
        }
      },
      { rootMargin: "0px 0px 200px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadNext]);

  const city = cityFor(place, resolved);
  const country = countryCodeFor(place, resolved);
  const heading = country ? `${city}, ${country}` : city;
  const subtitle =
    place.storyCount === 1 ? "1 lag" : `${place.storyCount} lags`;

  return (
    <>
      <div className="px-[20px] pt-[18px] pb-[14px] flex items-baseline justify-between gap-[12px]">
        <h2 className="font-ivy font-normal text-[#232323] text-[22px] md:text-[24px] leading-tight">
          {heading}
        </h2>
        <p className="font-montserrat text-[#2c2c2c]/60 text-[13px] shrink-0">
          {subtitle}
        </p>
      </div>

      <div
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-hide px-[12px] md:px-[16px] pb-[20px]"
        style={{
          WebkitOverflowScrolling: "touch",
          touchAction: "pan-y",
        }}
      >
        {threads.length === 0 && !loading && (
          <p className="pt-[24px] font-montserrat text-[#2c2c2c]/60 text-[14px]">
            No stories at this place.
          </p>
        )}
        <div className="flex flex-col">
          {threads.map((t) => (
            <PlacePanelStoryRow key={t._id} thread={t} />
          ))}
        </div>
        <div ref={sentinelRef} className="h-[1px]" />
        {loading && (
          <div className="pt-[16px] flex justify-center">
            <div className="w-[20px] h-[20px] rounded-full border-2 border-[#2c2c2c]/20 border-t-[#2c2c2c] animate-spin" />
          </div>
        )}
      </div>
    </>
  );
}

// Desktop: inline flex column, only rendered when a place is active.
// Contributes to the flex row so the map naturally shrinks by the panel's
// width when it appears.
export function PlaceStoriesInlinePanel({
  place,
  resolved,
}: {
  place: PlaceLocation;
  resolved: Record<string, ResolvedCoords>;
}) {
  return (
    <aside
      role="region"
      aria-label="Lags at place"
      className="hidden md:flex flex-col w-[340px] lg:w-[380px] h-full bg-[#F3F1EB] rounded-[20px] shadow-[0_4px_16px_rgba(0,0,0,0.06)] overflow-hidden"
    >
      <PanelBody
        key={place.placeId ?? place.formattedAddress}
        place={place}
        resolved={resolved}
      />
    </aside>
  );
}

// Mobile: bottom sheet. Always mounted so slide-in/out animates cleanly.
// Rendered as a top-level sibling of the map wrapper (outside its
// `overflow-hidden` box) so mobile browsers don't clip the fixed panel.
export function PlaceStoriesMobileSheet({
  place,
  resolved,
  onClose,
}: {
  place: PlaceLocation | null;
  resolved: Record<string, ResolvedCoords>;
  onClose: () => void;
}) {
  const [rendered, setRendered] = useState<PlaceLocation | null>(place);
  useEffect(() => {
    if (place) {
      setRendered(place);
      return;
    }
    const t = window.setTimeout(() => setRendered(null), 240);
    return () => window.clearTimeout(t);
  }, [place]);

  const open = place !== null;

  // Portal to document.body so no ancestor in the dashboard tree can
  // affect the sheet's positioning or pointer-events via an ancestor
  // transform/filter/overflow. Without this, iOS Safari routed every
  // touch inside the sheet to the Google Maps canvas behind — the aside
  // was effectively invisible to the pointer stream because an ancestor
  // had broken `position: fixed`'s viewport anchoring.
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  // Lock body scroll while the sheet is open so iOS treats touches inside
  // the sheet's `overflow-y-auto` list as sheet-scroll instead of page-
  // scroll (page-scroll chaining was swallowing taps + preventing the
  // list from scrolling at all on mobile).
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);


  if (!portalTarget) return null;

  return createPortal(
    <div className="md:hidden">
      {/* Backdrop covers only the 30vh ABOVE the sheet, not the sheet
          itself. iOS Safari's compositor was keeping the aside's old hit
          region (translate-y-full, offscreen) after the open transition
          while painting the new position — so taps on the visible sheet
          area were walking past the aside and landing on the backdrop
          when backdrop was `fixed inset-0`. Physically separating the
          two removes the hit-test ambiguity. */}
      <div
        onClick={onClose}
        className={`fixed top-0 left-0 right-0 z-30 bg-black/30 transition-opacity ${
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        style={{ bottom: "70vh" }}
        aria-hidden={!open}
      />
      {/* Slide via `bottom` instead of `transform: translateY`. iOS
          Safari's compositor was keeping the aside's pre-transform hit
          region (translate-y-full → offscreen) after the open animation
          completed, so every tap on the visible sheet walked past the
          aside and landed on the Google Maps canvas behind — Maps then
          fired `onMapClick` → handleClose. Positional animation keeps
          hit-testing in sync with paint. */}
      <aside
        role="dialog"
        aria-label="Lags at place"
        // stopPropagation on click + touchstart keeps any ancestor or
        // document-level listener (notably Google Maps' native touch
        // handlers, which were pinching/zooming the map as the user
        // swiped the sheet) from receiving gestures started on the sheet.
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className="fixed left-0 right-0 z-40 bg-[#F3F1EB] flex flex-col shadow-[0_-4px_20px_rgba(0,0,0,0.1)] rounded-t-[24px] overflow-hidden overscroll-contain"
        style={{
          height: "70vh",
          bottom: open ? 0 : "-70vh",
          transition: "bottom 240ms ease-out",
          pointerEvents: "auto",
          touchAction: "pan-y",
        }}
      >
        <div className="pt-[10px] pb-[6px] flex justify-center">
          <div className="w-[36px] h-[4px] rounded-full bg-black/[0.12]" />
        </div>
        {rendered && (
          <PanelBody
            key={rendered.placeId ?? rendered.formattedAddress}
            place={rendered}
            resolved={resolved}
          />
        )}
      </aside>
    </div>,
    portalTarget,
  );
}
