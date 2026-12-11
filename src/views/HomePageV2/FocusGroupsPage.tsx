"use client";

import { useEffect, useRef, useState } from "react";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import { useSiteChrome } from "./useSiteChrome";
import { APP_STORE_URL, PLAY_STORE_URL } from "../../utils/storeLinks";
import "./HomePage.css";

// Onboarding tutorial video served from /public. Compressed 720p MP4 that
// plays inside the portrait modal; swapped by the designer whenever we
// reshoot.
const TUTORIAL_VIDEO_SRC = "/focus-groups/tutorial.mp4";

// Focus Groups marketing page. Ported verbatim from
// focus-groups-page/index.html — same section order, same copy, same pixel
// measurements, same animations. Reuses the hp2 SiteHeader + SiteFooter so
// the chrome stays in lockstep with /, /newsletters, /contact, and the
// legal pages. All page-specific CSS lives under `.hp2.focus-groups` at
// the bottom of HomePage.css.

export default function FocusGroupsPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  useSiteChrome(rootRef, {
    revealGroups: [
      [".fg-who|p", 0, 0],
      [".fg-who|.fg-rule", 0, 0],
      [".fg-expect|.fg-tutorial-cta", 0, 0],
      [".fg-cards|.fg-card", 120, 100],
      [".fg-real|.fg-real-img", 0, 0],
      [".fg-real|.fg-real-txt p", 140, 250],
      [".fg-faq|.fg-side p", 0, 0],
      [".fg-faq|.fg-q", 60, 0],
    ],
    revealMarks: [
      [".fg-hero > p", "reveal", 0],
      [".fg-hero-img", "reveal", 0],
    ],
    revealOverrides: [
      [".fg-hero > p.fg-desk-only", "450ms"],
      [".fg-hero > p.fg-mob-only", "450ms"],
      [".fg-hero-img", "900ms"],
    ],
  });

  return (
    <div ref={rootRef} className="hp2 focus-groups">
      <SiteHeader />
      <main id="focus-groups">
        <Hero />
        <HeroImage />
        <WhoSection />
        <ExpectCards onOpenTutorial={() => setTutorialOpen(true)} />
        <RealPeopleBand />
        <FaqAccordion />
      </main>
      <SiteFooter />
      {tutorialOpen && (
        <TutorialModal onClose={() => setTutorialOpen(false)} />
      )}
    </div>
  );
}

// -------------------- Sections --------------------

function Hero() {
  return (
    <section className="fg-hero">
      <h1>
        Help shape the future
        <br />
        of Epoch Lag.
      </h1>
      <p className="fg-desk-only">
        We&apos;re building a more meaningful way to connect with the people
        who matter most, and we&apos;d love your input.
        <br className="fg-desk-br" />
        Join one of our upcoming focus groups, share your thoughts and
        experiences, and help us make Epoch Lag better.
        <br className="fg-desk-br" />
        As a thank-you for your time, you&apos;ll receive a{" "}
        <b>$15 Amazon gift card</b> upon completing the session.
      </p>
      <p className="fg-mob-only fg-mobc">
        Help us make Epoch Lag a better way to connect! Join a focus group,
        share your feedback, and receive a <b>$15 Amazon gift card</b> upon
        completing your session.
      </p>
    </section>
  );
}

function HeroImage() {
  return (
    <div className="fg-wrap fg-hero-img">
      <picture>
        <source media="(max-width: 1023px)" srcSet="/focus-groups/hero-m.jpg" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/focus-groups/hero.jpg"
          width={1240}
          height={658}
          alt="A grandfather smiling and holding the hand of a baby in a high chair, in a vintage family photograph"
        />
      </picture>
    </div>
  );
}

function WhoSection() {
  return (
    <section className="fg-wrap fg-who">
      <div className="fg-who-in">
        <h2>Who is Epoch Lag for?</h2>
        <p>
          Epoch Lag is for anyone who values meaningful connections and
          personal stories.
          <br className="fg-desk-br" />
          Whether you love discovering new ways to connect, sharing life
          experiences, preserving
          <br className="fg-desk-br" />
          family memories, exploring your ancestry, or creating a lasting
          legacy, Epoch Lag is a
          <br className="fg-desk-br" />
          place for you.
        </p>
      </div>
      <hr className="fg-rule" />
    </section>
  );
}

function ExpectCards({ onOpenTutorial }: { onOpenTutorial: () => void }) {
  return (
    <section className="fg-wrap fg-expect">
      <h2>What to expect</h2>
      <p className="fg-intro">
        You <b>MUST</b> complete all the steps below in order to receive
        compensation.
      </p>
      <div className="fg-tutorial-cta">
        <button
          type="button"
          className="fg-btn fg-tutorial-btn"
          onClick={onOpenTutorial}
        >
          See how to use the app
        </button>
      </div>
      <div className="fg-cards">
        <article className="fg-card fg-c1">
          <div className="fg-ico">
            <svg
              style={{ left: 0, top: 0 }}
              width={34}
              height={34}
              viewBox="0 0 34 34"
              fill="none"
              stroke="#000"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M7.08333 5.66699H26.9167C28.4815 5.66699 29.75 6.93552 29.75 8.50033V28.3337C29.75 29.8985 28.4815 31.167 26.9167 31.167H7.08333C5.51853 31.167 4.25 29.8985 4.25 28.3337V8.50033C4.25 6.93552 5.51853 5.66699 7.08333 5.66699Z" />
              <path d="M22.6641 2.83301V8.49967" />
              <path d="M11.3359 2.83301V8.49967" />
              <path d="M4.25 14.167H29.75" />
            </svg>
          </div>
          <h3>Before your session</h3>
          <div className="fg-items">
            <div className="fg-it">
              <span className="fg-n">01</span>
              <div>
                <div className="fg-t">Download the app</div>
                <p className="fg-d">
                  Download the Epoch Lag app in the{" "}
                  <a href={APP_STORE_URL} target="_blank" rel="noopener">
                    App Store
                  </a>{" "}
                  or{" "}
                  <a href={PLAY_STORE_URL} target="_blank" rel="noopener">
                    Google Play Store
                  </a>{" "}
                  and create an account
                </p>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">02</span>
              <div>
                <div className="fg-t">Allow contact and photo access</div>
                <p className="fg-d">
                  Allow access and send an invite link to a friend or family
                  member
                </p>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">03</span>
              <div>
                <div className="fg-t">Send a Lag or a prompt</div>
                <p className="fg-d">
                  Once that friend or family member has accepted the invite
                  link and created an account, send a prompt or Lag to them
                </p>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">04</span>
              <div>
                <div className="fg-t">Focus Group Signup</div>
                <p className="fg-d">
                  Once you have completed the 3 steps above, please email{" "}
                  <a href="mailto:hello@epochlag.com">hello@epochlag.com</a>{" "}
                  and we will send you a link to schedule your focus group.
                </p>
              </div>
            </div>
          </div>
        </article>

        <article className="fg-card fg-c2">
          <div className="fg-ico">
            <svg
              style={{ left: 8.9, top: 3 }}
              width={29}
              height={29}
              viewBox="0 0 29 29"
              fill="none"
              stroke="#000"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M28 13.677C28.0051 15.6455 27.5426 17.5873 26.65 19.3444C25.5916 21.4498 23.9646 23.2208 21.9511 24.4588C19.9377 25.6968 17.6173 26.3531 15.25 26.354C13.2702 26.3591 11.3172 25.8992 9.54999 25.0117L1 27.8454L3.85 19.3444C2.95739 17.5873 2.49484 15.6455 2.5 13.677C2.50091 11.3232 3.16091 9.01614 4.40607 7.01422C5.65123 5.0123 7.43237 3.3946 9.54999 2.34231C11.3172 1.45482 13.2702 0.99491 15.25 1.00004H16C19.1265 1.17154 22.0795 2.48364 24.2937 4.6851C26.5078 6.88656 27.8275 9.82269 28 12.9313V13.677Z" />
            </svg>
          </div>
          <h3>During your session</h3>
          <div className="fg-items">
            <div className="fg-it">
              <span className="fg-n">05</span>
              <div>
                <div className="fg-t">Attend the meeting</div>
                <p className="fg-d">
                  Attend your meeting on time with quality internet connection,{" "}
                  <b>camera on*</b>, meaningful contribution, and access to a
                  browser on a phone or computer
                </p>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">06</span>
              <div>
                <div className="fg-t">Share your feedback</div>
                <p className="fg-d">
                  Come prepared with notes, questions, and critiques regarding
                  the app (and web app if possible)
                </p>
              </div>
            </div>
          </div>
          <p className="fg-note">
            *Your camera must be on in order to qualify for compensation.
          </p>
        </article>

        <article className="fg-card fg-c3">
          <div className="fg-ico">
            <svg
              style={{ left: 0, top: 1.05 }}
              width={33}
              height={33}
              viewBox="0 0 33 33"
              fill="none"
              stroke="#000"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M27.5 16.5V30.25H5.5V16.5" />
              <path d="M2.75 9.625H30.25V16.5H2.75V9.625Z" />
              <path d="M16.5 30.25V9.625" />
              <path d="M16.5 9.625H10.3125C9.40082 9.625 8.52648 9.26284 7.88182 8.61818C7.23716 7.97352 6.875 7.09918 6.875 6.1875C6.875 5.27582 7.23716 4.40148 7.88182 3.75682C8.52648 3.11216 9.40082 2.75 10.3125 2.75C15.125 2.75 16.5 9.625 16.5 9.625Z" />
              <path d="M16.5 9.625H22.6875C23.5992 9.625 24.4735 9.26284 25.1182 8.61818C25.7628 7.97352 26.125 7.09918 26.125 6.1875C26.125 5.27582 25.7628 4.40148 25.1182 3.75682C24.4735 3.11216 23.5992 2.75 22.6875 2.75C17.875 2.75 16.5 9.625 16.5 9.625Z" />
            </svg>
          </div>
          <h3>After your session</h3>
          <div className="fg-items">
            <div className="fg-it">
              <span className="fg-n">07</span>
              <div>
                <div className="fg-t">Receive your gift card</div>
                <p className="fg-d">
                  Upon successful completion** of your meeting, you will
                  receive a $15 Amazon gift card by the end of the week of
                  your meeting
                </p>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">08</span>
              <div>
                <div className="fg-t">Make a lasting impact</div>
                <p className="fg-d">
                  Your feedback helps us build a more meaningful experience
                  for everyone.
                </p>
              </div>
            </div>
          </div>
          <p className="fg-note">
            **Participants should be aware that meetings are subject to
            cancellation on short notice, and that compensation is contingent
            upon the results of the meeting evaluation by host.
          </p>
        </article>
      </div>
    </section>
  );
}

function RealPeopleBand() {
  return (
    <section className="fg-real">
      <div className="fg-real-in">
        <div className="fg-real-txt">
          <h2>Built around real people.</h2>
          <p>We believe technology should bring us closer together.</p>
          <p>
            That&apos;s why we&apos;re building Epoch Lag around real people,
            real
            <br className="fg-desk-br" /> relationships, and the everyday
            moments that make life meaningful.
          </p>
          <p>
            By sharing your perspective, you&apos;re helping us create
            something
            <br className="fg-desk-br" /> that better reflects the way people
            want to connect, share, and
            <br className="fg-desk-br" /> remember.
          </p>
        </div>
        <figure className="fg-real-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/focus-groups/polaroid.png"
            width={926}
            height={800}
            alt="A smiling woman in glasses holding a baby in a kitchen, in a vintage polaroid"
          />
        </figure>
      </div>
    </section>
  );
}

// Answers are arrays of paragraphs so the newer privacy-focused Qs can
// render two blocks under one heading. Single-paragraph legacy answers
// stay as one-element arrays — same render path, zero conditional.
const FAQ_ITEMS: Array<{ q: string; a: string[] }> = [
  {
    q: "Why does Epoch Lag want access to my photos?",
    a: [
      "Photos are where family stories begin. With photo access, you can pull your images straight into a story or prompt, with no downloading, uploading or digging through folders. The easier it is to reach your photos, the richer the memories you can craft together.",
      "Your photos stay completely private. We don’t see them, no one at Epoch Lag does, and no one else does either. We never sell your data, and every photo you add is stored securely. You can turn photo access off anytime in your phone’s settings.",
    ],
  },
  {
    q: "Why does Epoch Lag want access to my contacts?",
    a: [
      "Family stories are better told together. Contact access lets you invite your mom, your cousins or your oldest friend in a couple of taps, so sending a story prompt or sharing a memory is as easy as sending a text. The more easily you can bring the people who matter into the conversation, the more stories get captured.",
      "Your contacts stay private and secure. We don’t see your contact list, no one at Epoch Lag does, and no one else does either. We never sell your data, and we only reach out to the people you choose to invite. You can turn contact access off anytime in your phone’s settings.",
    ],
  },
  {
    q: "What are Epoch Lag office hours?",
    a: [
      "Office hours are short open discussion meetings with a member of the Epoch Lag team. You can join at the time listed on our website to ask any question you have, from how the app works to how we keep your photos and contacts private.",
      "There’s no question too small. If anything about Epoch Lag gives you pause, we’d love to walk you through it, so you can feel confident capturing your family’s stories.",
    ],
  },
  {
    q: "Do I need to prepare anything?",
    a: [
      "Just bring your thoughts. Have your notes, questions and suggestions ready, and make sure you've installed Epoch Lag and created an account before your session.",
    ],
  },
  {
    q: "Do I need to be an existing Epoch Lag user?",
    a: [
      "No. Before your session, install Epoch Lag and create an account, then take some time to get familiar with the app and its features.",
    ],
  },
  {
    q: "How will I receive my $15 Amazon gift card?",
    a: [
      "You'll get your $15 Amazon gift card by the end of the week after you've successfully completed your session.",
    ],
  },
  {
    q: "What if I need to reschedule?",
    a: [
      "Plans change. Just reach out through the contact form on our website and we'll find a new time that works for you.",
    ],
  },
  {
    q: "Will my feedback be kept private?",
    a: ["Yes. Everything you share is always kept private."],
  },
  {
    q: "Who is Epoch Lag for?",
    a: [
      "Epoch Lag is for anyone who values meaningful connections and personal stories. Whether you love discovering new ways to connect, sharing life experiences, preserving family memories, exploring your ancestry, or creating a lasting legacy, Epoch Lag is a place for you.",
    ],
  },
];

function FaqAccordion() {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  return (
    <section className="fg-wrap fg-faq" id="contact">
      <div className="fg-faq-in">
        <div className="fg-side">
          <h2>FAQs</h2>
          <p>
            If you have more questions please contact us and we&rsquo;ll be
            happy to answer them.
          </p>
          <a className="fg-btn" href="/contact">
            Contact
          </a>
        </div>
        <div className="fg-acc">
          {FAQ_ITEMS.map((it, i) => {
            const isOpen = open.has(i);
            return (
              <div className="fg-q" key={i}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(i)}
                >
                  <span>{it.q}</span>
                  <span className="fg-pl">
                    <svg
                      width={16}
                      height={16}
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.5}
                      strokeLinecap="round"
                    >
                      <path d="M8 .75v14.5M.75 8h14.5" />
                    </svg>
                  </span>
                </button>
                <div className="fg-a">
                  <div>
                    {it.a.map((para, pi) => (
                      <p key={pi}>{para}</p>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// -------------------- Tutorial modal --------------------
// Portrait phone-style overlay matching the Figma mock: a cream rounded
// panel floating over a dimmed scrim, with a 42px grey circular close
// button top-right. The <video> renders with native controls (user can
// scrub, mute, go fullscreen) and starts paused — the Figma mock shows a
// play-button-over-poster state, which native <video controls> gives us
// for free. Escape key + backdrop click dismiss. Body scroll is locked
// while open so the page underneath can't drift.

function TutorialModal({ onClose }: { onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    // Focus the panel so Tab stays inside and Escape has a focus target.
    panelRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fg-tut"
      role="dialog"
      aria-modal="true"
      aria-label="How to use Epoch Lag"
      onClick={onClose}
    >
      <button
        type="button"
        className="fg-tut-close"
        aria-label="Close tutorial"
        onClick={onClose}
      >
        <svg
          width={10}
          height={10}
          viewBox="0 0 14 14"
          fill="none"
          stroke="#232323"
          strokeWidth={1.8}
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M1 1l12 12M13 1L1 13" />
        </svg>
      </button>
      <div
        className="fg-tut-panel"
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <video
          className="fg-tut-video"
          src={TUTORIAL_VIDEO_SRC}
          controls
          playsInline
          preload="metadata"
        />
      </div>
    </div>
  );
}
