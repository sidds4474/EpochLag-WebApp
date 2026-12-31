"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ARCHIVE } from "../../lib/newsletter/archive";

// Homepage carousel that previews the latest newsletter issues. Reuses the
// archive's .nl-card / .nl-frame look so it reads as a familiar continuation
// of the archive design. Scrolling is CSS-native (overflow-x + scroll-snap);
// arrow buttons just nudge the track by one card width and are disabled at
// the ends. On mobile the arrows hide and native swipe does the work.
//
// Auto-advances one card every AUTO_ADVANCE_MS, looping back to the start
// when it reaches the end. Pauses on hover, focus-within, when the user
// interacts with the track (touch/wheel/pointer), when the section is off
// screen, when the tab is hidden, and under prefers-reduced-motion.
//
// Entry animation (per-card rise with staggered --d) is driven by the shared
// useSiteChrome revealGroups wiring in HomePage.tsx — no local IO here.

const AUTO_ADVANCE_MS = 3500;

export default function NewsletterCarousel() {
  const issues = ARCHIVE;
  const sectionRef = useRef<HTMLElement>(null);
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

  // Auto-advance: tick every AUTO_ADVANCE_MS, moving one card width forward
  // or looping back to 0 when at the end. Paused while the user is hovering,
  // focused inside, actively interacting, the tab is hidden, or the section
  // is off screen.
  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let paused = false;
    let hovered = false;
    let focused = false;
    let visible = false;
    let interactionCooldown = 0;
    let timer: ReturnType<typeof setInterval> | null = null;

    const shouldRun = () =>
      visible && !hovered && !focused && !paused && !document.hidden;

    const tick = () => {
      if (!shouldRun()) return;
      if (Date.now() < interactionCooldown) return;
      const card = track.querySelector<HTMLElement>(".nl-card");
      const step = card ? card.offsetWidth + 20 : track.clientWidth * 0.8;
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (track.scrollLeft >= maxScroll - 2) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        track.scrollBy({ left: step, behavior: "smooth" });
      }
    };

    const start = () => {
      if (timer) return;
      timer = setInterval(tick, AUTO_ADVANCE_MS);
    };
    const stop = () => {
      if (!timer) return;
      clearInterval(timer);
      timer = null;
    };
    const sync = () => {
      if (shouldRun()) start();
      else stop();
    };

    const onEnter = () => {
      hovered = true;
      sync();
    };
    const onLeave = () => {
      hovered = false;
      sync();
    };
    const onFocusIn = () => {
      focused = true;
      sync();
    };
    const onFocusOut = () => {
      focused = false;
      sync();
    };
    const bumpInteraction = () => {
      interactionCooldown = Date.now() + AUTO_ADVANCE_MS;
    };
    const onVisibility = () => sync();

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          visible = e.isIntersecting;
        });
        sync();
      },
      { threshold: 0.2 },
    );
    io.observe(section);

    section.addEventListener("mouseenter", onEnter);
    section.addEventListener("mouseleave", onLeave);
    section.addEventListener("focusin", onFocusIn);
    section.addEventListener("focusout", onFocusOut);
    track.addEventListener("pointerdown", bumpInteraction);
    track.addEventListener("wheel", bumpInteraction, { passive: true });
    track.addEventListener("touchstart", bumpInteraction, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      io.disconnect();
      section.removeEventListener("mouseenter", onEnter);
      section.removeEventListener("mouseleave", onLeave);
      section.removeEventListener("focusin", onFocusIn);
      section.removeEventListener("focusout", onFocusOut);
      track.removeEventListener("pointerdown", bumpInteraction);
      track.removeEventListener("wheel", bumpInteraction);
      track.removeEventListener("touchstart", bumpInteraction);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (issues.length === 0) return null;

  return (
    <section
      className="nl-preview"
      aria-label="Latest newsletters"
      ref={sectionRef}
    >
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
