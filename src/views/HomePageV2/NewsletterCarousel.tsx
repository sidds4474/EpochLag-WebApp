"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ARCHIVE } from "../../lib/newsletter/archive";

// Homepage carousel that previews the latest newsletter issues. Reuses the
// archive's .nl-card / .nl-frame look so it reads as a familiar continuation
// of the archive design. Scrolling is CSS-native (overflow-x + scroll-snap);
// arrow buttons just nudge the track by one card width and are disabled at
// the ends. On mobile the arrows hide and native swipe does the work.
//
// Entry animation (per-card rise with staggered --d) is driven by the shared
// useSiteChrome revealGroups wiring in HomePage.tsx — no local IO here.

export default function NewsletterCarousel() {
  const issues = ARCHIVE;
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanPrev(el.scrollLeft > 2);
    setCanNext(el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateEdges();
    el.addEventListener("scroll", updateEdges, { passive: true });
    window.addEventListener("resize", updateEdges);
    return () => {
      el.removeEventListener("scroll", updateEdges);
      window.removeEventListener("resize", updateEdges);
    };
  }, [updateEdges]);

  const scrollByCard = useCallback((dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(".nl-card");
    const step = card ? card.offsetWidth + 20 : el.clientWidth * 0.8;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: step * dir,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, []);

  if (issues.length === 0) return null;

  return (
    <section className="nl-preview" aria-label="Latest newsletters">
      <div className="container">
        <div className="nl-preview-head">
          <h2>Latest Newsletters</h2>
          <div className="nl-preview-ctrls" aria-hidden="true">
            <button
              type="button"
              className="nl-arrow"
              onClick={() => scrollByCard(-1)}
              disabled={!canPrev}
              aria-label="Previous newsletters"
            >
              <svg viewBox="0 0 16 12" fill="none" stroke="#232323" strokeWidth={1.4}>
                <path d="M16 6H1.5M6 1.5L1.5 6 6 10.5" />
              </svg>
            </button>
            <button
              type="button"
              className="nl-arrow"
              onClick={() => scrollByCard(1)}
              disabled={!canNext}
              aria-label="Next newsletters"
            >
              <svg viewBox="0 0 16 12" fill="none" stroke="#232323" strokeWidth={1.4}>
                <path d="M0 6h14.5M10 1.5L14.5 6 10 10.5" />
              </svg>
            </button>
          </div>
        </div>

        <div className="nl-carousel" ref={trackRef}>
          {issues.map((issue) => (
            <article className="nl-card" key={issue.slug}>
              <div className="nl-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={issue.cover} alt="" loading="lazy" />
              </div>
              <p className="nl-date">
                <time dateTime={issue.dateISO}>{issue.date}</time>
              </p>
              <h3 className="nl-title">{issue.title}</h3>
              <a
                className="arrow-link nl-link"
                href={`/newsletters/${issue.slug}`}
                aria-label={`Read newsletter: ${issue.title}`}
              >
                <span>Read Newsletter</span>
                <svg viewBox="0 0 16 12" fill="none" stroke="#232323" strokeWidth={1.4}>
                  <path d="M0 6h14.5M10 1.5L14.5 6 10 10.5" />
                </svg>
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
