"use client";

import { useRef, useState, type FormEvent } from "react";
import SiteHeader from "../../views/HomePageV2/SiteHeader";
import SiteFooter from "../../views/HomePageV2/SiteFooter";
import { useSiteChrome } from "../../views/HomePageV2/useSiteChrome";
import "../../views/HomePageV2/HomePage.css";

// Contact page ported from contact-us-page/index.html. Two-column layout:
// head + live-demo card on the left, Name/Email/Message form on the right.
// Submit opens the viewer's mail app addressed to hello@epochlag.com so
// messages actually reach the inbox without a new backend endpoint.

const CONTACT_EMAIL = "hello@epochlag.com";
// Drop the designer's `?month=2026-12` so the picker always lands on the
// current month after the calendar rolls over.
const CALENDLY_DEMO_URL =
  "https://calendly.com/isabel-orem-epochlag/epoch-lag-drop-in-q-a";

export default function ContactView() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<{ text: string; ok: boolean }>({
    text: "",
    ok: false,
  });
  const [bad, setBad] = useState<{
    name?: boolean;
    email?: boolean;
    message?: boolean;
  }>({});

  useSiteChrome(rootRef);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const nameEl = form.elements.namedItem("name") as HTMLInputElement;
    const emailEl = form.elements.namedItem("email") as HTMLInputElement;
    const msgEl = form.elements.namedItem("message") as HTMLTextAreaElement;

    const name = nameEl.value.trim();
    const email = emailEl.value.trim();
    const message = msgEl.value.trim();
    const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);

    const next: typeof bad = {
      name: !name,
      email: !email || !emailOk,
      message: !message,
    };
    setBad(next);

    const firstBad =
      (next.name && nameEl) ||
      (next.email && emailEl) ||
      (next.message && msgEl) ||
      null;
    if (firstBad) {
      setStatus({
        text:
          firstBad === emailEl && email && !emailOk
            ? "Please enter a valid email address."
            : "Please fill in every field.",
        ok: false,
      });
      firstBad.focus();
      return;
    }

    const subject = `Message from ${name}`;
    const body = `${message}\n\n— ${name} (${email})`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus({ text: "Thank you! Your message has been sent.", ok: true });
    form.reset();
  }

  const clearField = (k: keyof typeof bad) => {
    if (bad[k] || status.text) {
      setBad((prev) => ({ ...prev, [k]: false }));
      setStatus({ text: "", ok: false });
    }
  };

  return (
    <div ref={rootRef} className="hp2 contact-us" id="top">
      <SiteHeader />

      <main id="contact">
        <div className="ct">
          <header className="ct-head">
            <h1>Contact Us</h1>
            <p>
              Have a question or need help? Contact us anytime, we&rsquo;re
              here for you.
            </p>
          </header>

          <form className="ct-form" onSubmit={onSubmit} noValidate>
            <div className={`fld${bad.name ? " bad" : ""}`}>
              <label className="sr" htmlFor="f-name">
                Name
              </label>
              <input
                id="f-name"
                name="name"
                type="text"
                placeholder="Name"
                autoComplete="name"
                required
                onInput={() => clearField("name")}
              />
            </div>
            <div className={`fld${bad.email ? " bad" : ""}`}>
              <label className="sr" htmlFor="f-email">
                Email
              </label>
              <input
                id="f-email"
                name="email"
                type="email"
                placeholder="Email"
                autoComplete="email"
                required
                onInput={() => clearField("email")}
              />
            </div>
            <div className={`fld fld-msg${bad.message ? " bad" : ""}`}>
              <label className="sr" htmlFor="f-msg">
                Message
              </label>
              <textarea
                id="f-msg"
                name="message"
                placeholder="Message"
                required
                onInput={() => clearField("message")}
              />
            </div>
            <p
              className={`ct-status${status.ok ? " ok" : ""}`}
              role="status"
              aria-live="polite"
            >
              {status.text}
            </p>
            <button className="btn send" type="submit">
              Send
            </button>
          </form>

          <aside className="demo">
            <h2>Get to know Epoch Lag.</h2>
            <p>
              Join our weekly live walkthrough to explore the app and get
              your questions answered.
            </p>
            <ul className="demo-meta">
              <li>
                <svg
                  width={24}
                  height={24}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#232323"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
                  <path d="M3.5 10h17M8 3v4M16 3v4" />
                </svg>
                <span>Every Friday</span>
              </li>
              <li>
                <svg
                  width={24}
                  height={24}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#232323"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5.2l3.3 2" />
                </svg>
                <span>1:30&ndash;2:00 PM ET</span>
              </li>
            </ul>
            <a
              className="btn btn-dark"
              href={CALENDLY_DEMO_URL}
              target="_blank"
              rel="noopener"
            >
              Join a Live Demo
            </a>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
