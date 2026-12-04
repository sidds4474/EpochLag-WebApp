"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import { useSiteChrome } from "./useSiteChrome";
import "./HomePage.css";

// Focus Groups marketing page. Ported verbatim from
// focus-groups-page/index.html — same section order, same copy, same pixel
// measurements, same animations. Reuses the hp2 SiteHeader + SiteFooter so
// the chrome stays in lockstep with /, /newsletters, /contact, and the
// legal pages. All page-specific CSS lives under `.hp2.focus-groups` at
// the bottom of HomePage.css.
//
// Interactive surfaces (calendar, time slots, custom scrollbar, FAQ
// accordion) are React state; booking is frontend-only for v1. The slot
// picker dispatches the same `epochlag:slot` / `epochlag:next`
// CustomEvents the HTML did, so the future scheduling integration can
// hook in with a single `document.addEventListener`.

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS: Array<string> = ["m", "t", "w", "t", "f", "s", "s"];

const pad = (n: number) => (n < 10 ? "0" : "") + n;

// Calendly event URL for the focus group. Deep-link patterns we use:
//   {base}?month=YYYY-MM&date=YYYY-MM-DD        → Calendly's date view
//   {base}/{YYYY-MM-DDTHH:MM:SS±HH:MM}?...      → Enter Details form for
//                                                 that exact local slot
// The offset reflects the viewer's local timezone — Calendly resolves the
// absolute time from that, so a user in IST hits an IST URL and lands on
// the right slot automatically.
const CALENDLY_URL =
  "https://calendly.com/isabel-orem-epochlag/epoch-lag-focus-group-r3";

function toCalendlyIso(localIso: string): string {
  // localIso = "YYYY-MM-DDTHH:MM" — append :00 seconds + local tz offset
  const [datePart, timePart] = localIso.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  const date = new Date(y, m - 1, d, hh, mm, 0);
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const oh = pad(Math.floor(abs / 60));
  const om = pad(abs % 60);
  return `${localIso}:00${sign}${oh}:${om}`;
}

function buildCalendlyUrl(selected: YMD, chosen: string | null): string {
  const monthQ = `${selected.y}-${pad(selected.m + 1)}`;
  const dateQ = `${selected.y}-${pad(selected.m + 1)}-${pad(selected.d)}`;
  const qs = `?month=${monthQ}&date=${dateQ}`;
  if (!chosen) return `${CALENDLY_URL}${qs}`;
  return `${CALENDLY_URL}/${toCalendlyIso(chosen)}${qs}`;
}

type DateCell = {
  y: number;
  m: number;
  d: number;
  out: boolean;
  avail: boolean;
  key: string;
};

type YMD = { y: number; m: number; d: number };

// Availability from /api/calendly/availability. Keyed by local date
// ("YYYY-MM-DD") so the calendar can enable/disable days without extra
// lookups and the slot list can render the day's real times in one pass.
type AvailabilitySlot = {
  isoUtc: string;
  localTime: string; // "HH:MM" 24h in viewer tz
  spotsRemaining?: number;
};
type Availability = {
  tz: string;
  days: Record<string, AvailabilitySlot[]>;
};

function dateKey(y: number, m: number, d: number): string {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function buildGrid(
  view: { y: number; m: number },
  today: Date,
  availableDayKeys: Set<string> | null,
): DateCell[] {
  const first = new Date(view.y, view.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const total = Math.ceil((lead + days) / 7) * 7;
  const cells: DateCell[] = [];
  for (let i = 0; i < total; i++) {
    const dt = new Date(view.y, view.m, 1 - lead + i);
    const out = dt.getMonth() !== view.m;
    const k = dateKey(dt.getFullYear(), dt.getMonth(), dt.getDate());
    // Only Calendly-confirmed days are bookable. If the API is still
    // loading or failed, every date stays disabled — we'd rather show
    // a quiet picker than invite the user to click a date that doesn't
    // actually have availability.
    const avail = Boolean(
      !out && availableDayKeys && availableDayKeys.has(k) && dt >= today,
    );
    cells.push({
      y: dt.getFullYear(),
      m: dt.getMonth(),
      d: dt.getDate(),
      out,
      avail,
      key: `${k}-${i}`,
    });
  }
  return cells;
}

function formatSlotLabel(hhmm: string): string {
  const [hh, mm] = hhmm.split(":").map(Number);
  const ap = hh >= 12 ? "pm" : "am";
  const h12 = hh > 12 ? hh - 12 : hh === 0 ? 12 : hh;
  return `${h12}:${pad(mm)} ${ap}`;
}

export default function FocusGroupsPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useSiteChrome(rootRef, {
    revealGroups: [
      [".fg-who|p", 0, 0],
      [".fg-who|.fg-rule", 0, 0],
      [".fg-cards|.fg-card", 120, 0],
      [".fg-book|.fg-lead", 0, 0],
      [".fg-book|.fg-cal", 0, 0],
      [".fg-book|.fg-times", 150, 0],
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
        <ExpectCards />
        <BookingSection />
        <RealPeopleBand />
        <FaqAccordion />
      </main>
      <SiteFooter />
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

function ExpectCards() {
  return (
    <section className="fg-wrap fg-expect">
      <h2>What to expect</h2>
      <p className="fg-intro">
        You <b>MUST</b> complete all 8 steps in order to participate and
        receive compensation.
      </p>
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
                <div className="fg-t">Book your session</div>
                <p className="fg-d">
                  Schedule your 20 minute focus group call with us using the
                  calendar below.
                </p>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">02</span>
              <div>
                <div className="fg-t">Download the app</div>
                <p className="fg-d">
                  Download the Epoch Lag app in the App Store or Google Play
                  Store, and <b>create an account</b> with Epoch Lag
                </p>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">03</span>
              <div>
                <div className="fg-t">Allow photo access on the app</div>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">04</span>
              <div>
                <div className="fg-t">Connect with a loved one</div>
              </div>
            </div>
            <div className="fg-it">
              <span className="fg-n">05</span>
              <div>
                <div className="fg-t">Use this app</div>
                <p className="fg-d">
                  Send a prompt or story to your connection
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
              <span className="fg-n">04</span>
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
              <span className="fg-n">05</span>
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
              <span className="fg-n">06</span>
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
              <span className="fg-n">07</span>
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

function BookingSection() {
  // Hydration-safe: the server render doesn't know the viewer's current
  // date, so we initialise `today` to `null` and populate it in a
  // client-only effect. Until that runs the picker renders its chrome
  // with nothing selected — no fake dates, no hydration mismatch.
  const [today, setToday] = useState<Date | null>(null);
  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  const [selected, setSelected] = useState<YMD | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setToday(t);
    setView({ y: t.getFullYear(), m: t.getMonth() });
    setSelected({ y: t.getFullYear(), m: t.getMonth(), d: t.getDate() });
  }, []);

  // Real availability from /api/calendly/availability. Fetched on mount
  // for a 60-day window starting today, and re-fetched whenever the tab
  // regains focus so a user returning from Calendly sees the updated
  // availability (the slot they or someone else just booked disappears
  // without a full page reload). If the API fails or the token isn't
  // configured, `availability` stays null and every date is disabled —
  // no fake data ever surfaces to the user.
  const [availability, setAvailability] = useState<Availability | null>(null);
  useEffect(() => {
    if (!today) return;
    let cancelled = false;
    const start = dateKey(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );
    const endDt = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + 60,
    );
    const end = dateKey(
      endDt.getFullYear(),
      endDt.getMonth(),
      endDt.getDate(),
    );
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

    async function loadAvailability() {
      try {
        // `_t=` is a per-request cache-buster — bypasses the browser's
        // own HTTP cache so a stale window on visibility change can't
        // mask a fresh server response.
        const r = await fetch(
          `/api/calendly/availability?start=${start}&end=${end}&tz=${encodeURIComponent(tz)}&_t=${Date.now()}`,
          { cache: "no-store" },
        );
        if (!r.ok) return;
        const data = (await r.json()) as Availability;
        if (cancelled || !data?.days) return;
        setAvailability(data);
      } catch {
        /* keep the previous state if we can't reach the server */
      }
    }

    void loadAvailability();

    // Refetch whenever the tab comes back into focus. Visibility change
    // fires both for tab-switches and window-focus returns (coming back
    // from the Calendly booking tab), covering all the cases we care
    // about without a periodic poll.
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadAvailability();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [today]);

  const availableDayKeys = useMemo(() => {
    if (!availability) return null;
    const s = new Set<string>();
    for (const k of Object.keys(availability.days)) {
      if ((availability.days[k] ?? []).length > 0) s.add(k);
    }
    return s;
  }, [availability]);

  const cells = useMemo(
    () => (view && today ? buildGrid(view, today, availableDayKeys) : []),
    [view, today, availableDayKeys],
  );
  const slots = useMemo((): AvailabilitySlot[] => {
    if (!selected) return [];
    const k = dateKey(selected.y, selected.m, selected.d);
    return availability?.days[k] ?? [];
  }, [availability, selected]);

  // Reset chosen time whenever the selected date changes.
  useEffect(() => {
    if (!selected) return;
    setChosen(null);
  }, [selected?.y, selected?.m, selected?.d]);

  const onPrev = () => {
    setView((v) => {
      if (!v) return v;
      let y = v.y;
      let m = v.m - 1;
      if (m < 0) {
        m = 11;
        y -= 1;
      }
      return { y, m };
    });
  };
  const onNext = () => {
    setView((v) => {
      if (!v) return v;
      let y = v.y;
      let m = v.m + 1;
      if (m > 11) {
        m = 0;
        y += 1;
      }
      return { y, m };
    });
  };

  const pickDate = (c: DateCell) => {
    setSelected({ y: c.y, m: c.m, d: c.d });
    setView({ y: c.y, m: c.m });
  };

  const pickSlot = (slot: AvailabilitySlot) => {
    if (!selected) return;
    // Our internal `chosen` stays in the same `YYYY-MM-DDTHH:MM` local
    // shape so `buildCalendlyUrl` + `toCalendlyIso` can keep their
    // existing contract. The ISO we got from the API is UTC; we convert
    // via the slot's localTime we already resolved in the viewer tz.
    const dt = `${selected.y}-${pad(selected.m + 1)}-${pad(selected.d)}T${slot.localTime}`;
    setChosen(dt);
    document.dispatchEvent(
      new CustomEvent("epochlag:slot", {
        detail: { datetime: dt, isoUtc: slot.isoUtc },
      }),
    );
  };

  const onGo = () => {
    if (!chosen || !selected) return;
    const url = buildCalendlyUrl(selected, chosen);
    // Keep the CustomEvent so any future analytics / wiring can tap in,
    // then open the Calendly deep-link in a new tab so the marketing
    // page stays where the user left it.
    document.dispatchEvent(
      new CustomEvent("epochlag:next", { detail: { datetime: chosen, url } }),
    );
    window.open(url, "_blank", "noopener");
  };

  // Custom scrollbar for the slots list.
  const slotsRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);

  const syncThumb = useCallback(() => {
    const el = slotsRef.current;
    const thumb = thumbRef.current;
    const track = trackRef.current;
    if (!el || !thumb || !track) return;
    const vh = el.clientHeight;
    const sh = el.scrollHeight;
    const max = sh - vh;
    if (max <= 0) {
      track.style.visibility = "hidden";
      return;
    }
    track.style.visibility = "visible";
    const th = Math.max(32, (vh * vh) / sh);
    thumb.style.height = th + "px";
    thumb.style.top = (el.scrollTop / max) * (vh - th) + "px";
  }, []);

  useEffect(() => {
    syncThumb();
    const el = slotsRef.current;
    const onScroll = () => syncThumb();
    const onResize = () => syncThumb();
    if (el) el.addEventListener("scroll", onScroll);
    window.addEventListener("resize", onResize);
    return () => {
      if (el) el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [syncThumb, selected?.y, selected?.m, selected?.d]);

  const dragStateRef = useRef<{ startY: number; startTop: number } | null>(null);
  const onThumbDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    thumbRef.current?.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startY: e.clientY,
      startTop: slotsRef.current?.scrollTop ?? 0,
    };
  };
  const onThumbMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = dragStateRef.current;
    const el = slotsRef.current;
    const th = thumbRef.current?.offsetHeight ?? 0;
    if (!s || !el) return;
    const vh = el.clientHeight;
    const sh = el.scrollHeight;
    el.scrollTop =
      s.startTop + ((e.clientY - s.startY) * (sh - vh)) / (vh - th);
  };
  const onThumbUp = () => {
    dragStateRef.current = null;
  };

  const timesForLabel = selected
    ? `Times for ${MONTHS[selected.m]} ${pad(selected.d)}, ${selected.y}`
    : "";

  return (
    <section className="fg-wrap fg-book" id="book">
      <div className="fg-book-in">
        <h2>Let&apos;s find a time to talk.</h2>
        <p className="fg-lead">
          Choose a date and time that works for you using the calendar below.
          Once you&apos;ve booked, you&apos;ll receive a
          <br className="fg-desk-br" />
          confirmation email with everything you need to join the
          conversation. We look forward to hearing from you.
        </p>

        <div className="fg-cal-row">
          <div className="fg-cal">
            <div className="fg-cal-head">
              <button
                className="fg-cal-nav"
                onClick={onPrev}
                aria-label="Previous month"
                type="button"
              >
                <svg
                  width={8}
                  height={13}
                  viewBox="0 0 8 13"
                  fill="none"
                  stroke="#000"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6.5 1.5L1.5 6.5l5 5" />
                </svg>
              </button>
              <div className="fg-mo" aria-live="polite">
                {view ? `${MONTHS[view.m]} ${view.y}` : " "}
              </div>
              <button
                className="fg-cal-nav"
                onClick={onNext}
                aria-label="Next month"
                type="button"
              >
                <svg
                  width={8}
                  height={13}
                  viewBox="0 0 8 13"
                  fill="none"
                  stroke="#000"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M1.5 1.5l5 5-5 5" />
                </svg>
              </button>
            </div>
            <div className="fg-cal-line" />
            <div
              className="fg-cal-grid"
              role="grid"
              aria-label="Choose a date"
            >
              {WEEKDAYS.map((w, i) => (
                <div
                  key={`wd-${i}`}
                  className="fg-wd"
                  role="columnheader"
                >
                  {w}
                </div>
              ))}
              {cells.map((c) => {
                const on = Boolean(
                  selected &&
                    c.y === selected.y &&
                    c.m === selected.m &&
                    c.d === selected.d,
                );
                return (
                  <button
                    key={c.key}
                    type="button"
                    className={c.out ? "out" : undefined}
                    disabled={!c.avail}
                    aria-pressed={on}
                    aria-label={`${MONTHS[c.m]} ${c.d}, ${c.y}`}
                    onClick={() => pickDate(c)}
                  >
                    <span>{pad(c.d)}</span>
                  </button>
                );
              })}
            </div>
            <div className="fg-pills">
              <span className="fg-pill p1">
                <svg
                  width={17}
                  height={17}
                  viewBox="0 0 17 17"
                  fill="none"
                  stroke="#232323"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <circle cx="8.5" cy="8.5" r="7.5" />
                  <path d="M8.5 4.3v4.4l2.9 1.6" />
                </svg>
                20 min
              </span>
              <span className="fg-pill p2">
                <svg
                  width={19}
                  height={12}
                  viewBox="0 0 19 12"
                  fill="none"
                  stroke="#232323"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <rect x="0.75" y="0.75" width="11.5" height="10.5" rx="1.8" />
                  <path d="M12.25 4.4L17.8 1.4v9.2l-5.55-3" />
                </svg>
                Online Session
              </span>
              <span className="fg-pill p3">
                <svg
                  width={17}
                  height={17}
                  viewBox="0 0 33 33"
                  fill="none"
                  stroke="#232323"
                  strokeWidth={3}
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
                15$ Amazon gift card
              </span>
            </div>
          </div>

          <div className="fg-times">
            <h3>What time works best</h3>
            <p className="fg-sub">{timesForLabel}</p>
            <div className="fg-slots-wrap">
              <div
                className="fg-slots"
                ref={slotsRef}
                tabIndex={0}
                role="group"
                aria-label="Available times"
              >
                {slots.map((s) => {
                  const on = Boolean(
                    selected &&
                      chosen ===
                        `${selected.y}-${pad(selected.m + 1)}-${pad(selected.d)}T${s.localTime}`,
                  );
                  return (
                    <button
                      key={s.isoUtc}
                      type="button"
                      className="fg-slot"
                      aria-pressed={on}
                      onClick={() => pickSlot(s)}
                    >
                      {formatSlotLabel(s.localTime)}
                      {typeof s.spotsRemaining === "number" && s.spotsRemaining > 0 && (
                        <span className="fg-slot-spots">
                          {" "}
                          · {s.spotsRemaining} left
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="fg-sb-track" ref={trackRef} aria-hidden>
                <div
                  className="fg-sb-thumb"
                  ref={thumbRef}
                  onPointerDown={onThumbDown}
                  onPointerMove={onThumbMove}
                  onPointerUp={onThumbUp}
                  onPointerCancel={onThumbUp}
                />
              </div>
            </div>
            <div
              className={`fg-next-wrap ${chosen ? "show" : ""}`}
              aria-live="polite"
            >
              <button
                className="fg-btn fg-next-btn"
                type="button"
                tabIndex={chosen ? 0 : -1}
                onClick={onGo}
              >
                Next
              </button>
            </div>
          </div>
        </div>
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

const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: "Do I need to prepare anything?",
    a: "Just bring your thoughts. Have your notes, questions and suggestions ready, and make sure you've installed Epoch Lag and created an account before your session.",
  },
  {
    q: "Do I need to be an existing Epoch Lag user?",
    a: "No. Before your session, install Epoch Lag and create an account, then take some time to get familiar with the app and its features.",
  },
  {
    q: "How will I receive my $15 Amazon gift card?",
    a: "You'll get your $15 Amazon gift card by the end of the week after you've successfully completed your session.",
  },
  {
    q: "What if I need to reschedule?",
    a: "Plans change. Just reach out through the contact form on our website and we'll find a new time that works for you.",
  },
  {
    q: "Will my feedback be kept private?",
    a: "Yes. Everything you share is always kept private.",
  },
  {
    q: "Who is Epoch Lag for?",
    a: "Epoch Lag is for anyone who values meaningful connections and personal stories. Whether you love discovering new ways to connect, sharing life experiences, preserving family memories, exploring your ancestry, or creating a lasting legacy, Epoch Lag is a place for you.",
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
                    <p>{it.a}</p>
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
