"use client";

import { useEffect, useRef } from "react";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import { useSiteChrome } from "./useSiteChrome";
import "./HomePage.css";

// About Us marketing page. Ported verbatim from about-us-page/index.html —
// same section order, copy, pixel measurements, and animations. Reuses the
// hp2 SiteHeader + SiteFooter so the chrome stays in lockstep with /,
// /newsletters, /contact, /focus-groups, and the legal pages. All page-
// specific CSS lives under `.hp2.about-us` at the bottom of HomePage.css.

export default function AboutPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useSiteChrome(rootRef, {
    revealGroups: [
      [".au-who|p", 0, 0],
      [".au-who|.au-rule", 0, 0],
      [".au-mv|.au-vcard", 120, 0],
      [".au-team|.au-team-txt p", 0, 0],
      [".au-team|.au-team-img", 0, 0],
      [".au-cta|p", 120, 0],
      [".au-cta|.au-btn", 300, 0],
    ],
    revealMarks: [
      [".au-hero > p", "reveal", 0],
      [".au-hero-img", "reveal", 0],
    ],
    revealOverrides: [
      [".au-hero > p", "450ms"],
      [".au-hero-img", "900ms"],
    ],
  });

  // Autoplay retry — Safari + low-power modes occasionally block the
  // first play() even when muted. Mirrors the retry pattern from the
  // designer's HTML so the hero video eventually starts on any browser.
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduce) {
      v.removeAttribute("autoplay");
      v.removeAttribute("loop");
      v.pause();
      return;
    }
    const tryPlay = () => {
      if (!v.paused) return;
      const p = v.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    };
    tryPlay();
    const opts: AddEventListenerOptions = { once: true, passive: true };
    window.addEventListener("pointerdown", tryPlay, opts);
    window.addEventListener("touchstart", tryPlay, opts);
    window.addEventListener("keydown", tryPlay, opts);
    window.addEventListener("scroll", tryPlay, opts);
    const onClick = () => tryPlay();
    v.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("pointerdown", tryPlay);
      window.removeEventListener("touchstart", tryPlay);
      window.removeEventListener("keydown", tryPlay);
      window.removeEventListener("scroll", tryPlay);
      v.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div ref={rootRef} className="hp2 about-us">
      <SiteHeader />
      <main id="about">
        <section className="au-hero">
          <h1>
            The story behind
            <br className="au-h-br" /> Epoch Lag
          </h1>
          <p>
            Thank you for stopping by and learning about what we are building
            here at Epoch Lag. We appreciate you considering trying our app
            and hope that you, your family, and loved ones are able to get as
            much value out of using it as we do.
          </p>
        </section>

        <div className="au-wrap au-hero-img">
          <video
            ref={videoRef}
            className="au-hero-vid"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster="/about/hero-poster.jpg"
            width={1240}
            height={657}
            aria-label="Vintage home-movie footage of a man and a child holding a camera"
          >
            <source
              src="/about/hero-m.mp4"
              type="video/mp4"
              media="(max-width: 767px)"
            />
            <source src="/about/hero.mp4" type="video/mp4" />
          </video>
        </div>

        <section className="au-wrap au-who">
          <div className="au-who-in">
            <h2>A bit about us</h2>
            <p>
              We love stories and believe life is more interesting with
              reflection, in capturing moments and memories, and sharing
              those privately.
            </p>
          </div>
          <hr className="au-rule" />
          <div className="au-mv">
            <article className="au-vcard">
              <div className="au-ico">
                <svg
                  aria-hidden
                  width={38}
                  height={38}
                  viewBox="0 0 38 38"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M34.8307 19.0003C34.8307 27.7448 27.7419 34.8337 18.9974 34.8337C10.2529 34.8337 3.16406 27.7448 3.16406 19.0003C3.16406 10.2558 10.2529 3.16699 18.9974 3.16699C27.7419 3.16699 34.8307 10.2558 34.8307 19.0003Z"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    stroke="#232323"
                  />
                  <path
                    d="M34.8333 19H28.5"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    stroke="#232323"
                  />
                  <path
                    d="M9.4974 19H3.16406"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    stroke="#232323"
                  />
                  <path
                    d="M19 9.50033V3.16699"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    stroke="#232323"
                  />
                  <path
                    d="M19 34.8333V28.5"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    stroke="#232323"
                  />
                </svg>
              </div>
              <h3>Our Mission</h3>
              <p>To strengthen human connection through storytelling.</p>
            </article>
            <article className="au-vcard">
              <div className="au-ico">
                <svg
                  aria-hidden
                  width={38}
                  height={38}
                  viewBox="0 0 38 38"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M22.9583 30.8753H15.0417M22.9583 30.8753C22.9583 29.7456 22.9583 29.1807 23.0186 28.8058C23.2131 27.5971 23.2471 27.521 24.0179 26.5698C24.2569 26.2749 25.1442 25.4804 26.9186 23.8915C29.3469 21.7171 30.875 18.558 30.875 15.042C30.875 8.48361 25.5584 3.16699 19 3.16699C12.4416 3.16699 7.125 8.48361 7.125 15.042C7.125 18.558 8.65308 21.7171 11.0814 23.8915C12.8558 25.4804 13.7431 26.2749 13.9821 26.5698C14.7529 27.521 14.7869 27.5971 14.9814 28.8058C15.0417 29.1807 15.0417 29.7456 15.0417 30.8753M22.9583 30.8753C22.9583 32.3551 22.9583 33.095 22.6401 33.6462C22.4317 34.0072 22.1319 34.307 21.7708 34.5155C21.2197 34.8337 20.4798 34.8337 19 34.8337C17.5202 34.8337 16.7803 34.8337 16.2292 34.5155C15.8681 34.307 15.5683 34.0072 15.3599 33.6462C15.0417 33.095 15.0417 32.3551 15.0417 30.8753"
                    strokeWidth={2}
                    stroke="#232323"
                  />
                  <path
                    d="M19 26.9167V23.75"
                    strokeWidth={2}
                    strokeLinecap="round"
                    stroke="#232323"
                  />
                  <path
                    d="M21.7439 22.167C21.1963 23.1135 20.1729 23.7503 19.0008 23.7503C17.8287 23.7503 16.8053 23.1135 16.2578 22.167"
                    strokeWidth={2}
                    strokeLinecap="round"
                    stroke="#232323"
                  />
                </svg>
              </div>
              <h3>Our Solution</h3>
              <p>
                To ask questions, share stories, preserve memories. And
                through a product that makes it easy to do those things.
              </p>
            </article>
          </div>
        </section>

        <section className="au-wrap au-team">
          <div className="au-team-txt">
            <h2>Who We Are</h2>
            <p>
              We are a small team based in Brooklyn, New York &ndash; and
              with team members spanning New Jersey, Upstate New York,
              Texas; Quebec, Canada and northern India. We are small but
              mighty and are a talented team of builders, designers,
              strategists, storytellers.
            </p>
          </div>
          <div className="au-team-img">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/about/team.jpg"
              width={1208}
              height={688}
              alt="Two young children tending a flower garden, one holding a yellow watering can"
              loading="lazy"
            />
          </div>
        </section>

        <section className="au-cta" id="contact">
          <p>
            We are always excited to hear from users and people interested in
            what we are building. So if you want to connect with us to learn
            more, or are interested in a role on our team, please don&rsquo;t
            hesitate to reach out to us at:{" "}
            <a href="mailto:hello@epochlag.com">hello@epochlag.com</a>.
          </p>
          <p>Thank you again! We hope to connect with you soon!</p>
          <a className="au-btn" href="/contact">
            Contact Us
          </a>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
