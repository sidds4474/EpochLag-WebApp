"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import TryShell from "./TryShell";
import TryWaveform from "./TryWaveform";
import { useTryDraftGuard } from "./useTryDraftGuard";
import { useAppDispatch, useAppSelector } from "../../lib/onboarding/store";
import { type TryBlock } from "./tryBlocks";
import { useCommitTryStory } from "./useCommitTryStory";
import { useAuth } from "../../lib/auth/AuthProvider";
import { runAnonMergeSync } from "../../lib/onboarding/merge/runAnonMergeSync";

// Step 3 — preview rendered inline inside the marketing-site chrome
// (not a modal). The marketing SiteHeader + SiteFooter from TryShell
// bracket a vertical story layout: polaroid cover, title, date/location
// chips, blocks in order, music track. Floating action bar at the
// bottom carries Save-in-app + Download-as-PDF. PrintLayout is still
// mounted (hidden) to feed the browser's Save-as-PDF path.

export default function TryPreview() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const isAuthenticated = !!user;
  if (typeof window !== "undefined") {
    console.log(
      "[TryPreview] render; pathname:",
      window.location.pathname,
      "isAuthenticated:",
      isAuthenticated
    );
  }

  useEffect(() => {
    console.log("[TryPreview] mount; pathname:", window.location.pathname);
    function onPop(e: PopStateEvent) {
      console.log(
        "[TryPreview] popstate heard; new pathname:",
        window.location.pathname,
        "state:",
        e.state
      );
    }
    window.addEventListener("popstate", onPop);
    return () => {
      console.log(
        "[TryPreview] unmount; pathname was:",
        window.location.pathname
      );
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  // Freshness guard — wipes any stale draft state on first mount per
  // browser session, even if the visitor landed here directly.
  useTryDraftGuard();
  const title = useAppSelector((s) => s.createALag.title);
  const date = useAppSelector((s) => s.createALag.date);
  const location = useAppSelector((s) => s.createALag.location);
  const coverUri = useAppSelector((s) => s.createALag.coverUri);
  const music = useAppSelector((s) => s.createALag.music);
  const blocks = useAppSelector((s) => s.createALag.tryBlocks);

  const { commit, busy: saving } = useCommitTryStory();

  function handleDownloadPdf() {
    // Use the browser's built-in print-to-PDF — the print stylesheet
    // hides everything except the PrintLayout so the exported PDF is
    // just the rendered story. Works offline, needs no server-side
    // renderer, and the user keeps the same "Save as PDF" destination
    // dialog they know from every other site.
    const docTitleBefore = document.title;
    document.title = title || "Epoch Lag story";
    window.print();
    document.title = docTitleBefore;
  }

  async function handleSaveInApp() {
    const ok = await commit();
    if (!ok) return;

    // Branch on auth state:
    //  • Signed-in visitor → merge the just-committed anon draft into
    //    their existing account right here, then drop them on /home with
    //    the fresh story attached. No signup detour.
    //  • Anonymous visitor → route to /onboarding/create-account. The
    //    signup success handler there fires runAnonMergeSync for us.
    if (isAuthenticated) {
      console.log("[TryPreview.save] authed path — starting merge");
      const result = await dispatch(runAnonMergeSync({ source: "email" }));
      console.log("[TryPreview.save] merge result:", result);
      const threadPath = result?.threadId
        ? `/thread/${result.threadId}`
        : "/home";

      // router.replace was being cancelled by the subsequent router.push
      // before it could commit — the final history ended up as
      // [..., /try, /try/details, /try/preview, /thread/<id>] with /home
      // never appearing anywhere. Fix: insert /home as a browser history
      // entry via raw pushState (Next doesn't rerender for this, which
      // is fine — we don't need /home to actually mount, only to exist
      // in history as the destination for popstate). Then router.push
      // the thread on top as a normal Next navigation.
      if (typeof window !== "undefined") {
        console.log(
          "[TryPreview.save] pushState('/home'); current pathname:",
          window.location.pathname
        );
        window.history.pushState({}, "", "/home");
        console.log(
          "[TryPreview.save] after pushState; current pathname:",
          window.location.pathname
        );
      }
      console.log("[TryPreview.save] router.push:", threadPath);
      router.push(threadPath);
      return;
    }

    router.push("/onboarding/create-account?from=try");
  }

  return (
    <TryShell>
      <section className="try-page try-page--preview">
        <StoryPreviewView
          title={title}
          date={date}
          location={location}
          coverUri={coverUri}
          music={music}
          blocks={blocks}
        />

        <div className="try-preview-dock">
          <button
            type="button"
            className="try-preview-dock__save"
            onClick={handleSaveInApp}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save story in the app"}
          </button>
          <button
            type="button"
            className="try-preview-dock__pdf"
            onClick={handleDownloadPdf}
          >
            Download as PDF
          </button>
        </div>
      </section>

      {/* Hidden on screen, visible only in the print viewport. Flows the
          story top-to-bottom with explicit pt-based layout so the browser's
          "Save as PDF" captures every block without clipping. */}
      <PrintLayout
        title={title}
        date={date}
        location={location}
        coverUri={coverUri}
        music={music}
        blocks={blocks}
      />
    </TryShell>
  );
}

// Inline story preview rendered inside the marketing-site chrome. Same
// block set as the PDF layout, but screen-sized and non-interactive.
function StoryPreviewView({
  title,
  date,
  location,
  coverUri,
  music,
  blocks,
}: {
  title: string;
  date: string | null;
  location: { formattedAddress: string | null; city: string | null } | null;
  coverUri: string | null;
  music: { trackName: string; artistName: string; artworkUrl: string } | null;
  blocks: TryBlock[];
}) {
  const dateChip = date ? formatDate(date) : "";
  const locationText =
    location?.formattedAddress || location?.city || "";
  const rows = packBodyRows(blocks);

  return (
    <article className="try-story-preview">
      {title && <h1 className="try-story-preview__title">{title}</h1>}

      {coverUri && (
        <div className="try-story-preview__cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverUri} alt="" />
        </div>
      )}

      {(dateChip || locationText) && (
        <>
          <div className="try-story-preview__chips">
            {dateChip && (
              <span className="try-story-preview__chip">
                <CalendarMiniIcon />
                {dateChip}
              </span>
            )}
            {locationText && (
              <span className="try-story-preview__chip">
                <PinMiniIcon />
                {locationText}
              </span>
            )}
          </div>
          <div className="try-story-preview__divider" aria-hidden />
        </>
      )}

      <div className="try-story-preview__blocks">
        {rows.map((row, i) => {
          const isFirstText = row.kind === "single" && row.block.type === "text";
          const useDropCap =
            i === 0 ||
            (i === 1 && rows[0].kind === "single" && rows[0].block.type === "text" === false);
          return row.kind === "tile" ? (
            <div key={i} className="try-story-preview__tile-row">
              {row.blocks.map((b) => (
                <PreviewTile key={b.id} block={b} />
              ))}
            </div>
          ) : (
            <PreviewSingleBlock
              key={row.block.id}
              block={row.block}
              dropCap={isFirstText && i === findFirstTextIndex(rows)}
            />
          );
        })}

        {music && (
          <div className="try-story-preview__music">
            {music.artworkUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={music.artworkUrl} alt="" />
            )}
            <div>
              <div className="try-story-preview__music-track">
                {music.trackName}
              </div>
              <div className="try-story-preview__music-artist">
                {music.artistName}
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function findFirstTextIndex(rows: Row[]): number {
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    if (r.kind === "single" && r.block.type === "text" && r.block.text.trim()) {
      return i;
    }
  }
  return -1;
}

function CalendarMiniIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#2c2c2c" strokeWidth="1.6">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

function PinMiniIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#2c2c2c" strokeWidth="1.6">
      <path d="M12 21s-7-7.3-7-12a7 7 0 0114 0c0 4.7-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </svg>
  );
}

function PreviewTile({
  block,
}: {
  block: Extract<TryBlock, { type: "image" | "video" }>;
}) {
  const src = block.uploadedUrl || block.previewUrl;
  if (!src) return null;
  if (block.type === "image") {
    return (
      <div className="try-story-preview__tile">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" />
      </div>
    );
  }
  return (
    <div className="try-story-preview__tile">
      <video src={src} controls playsInline />
    </div>
  );
}

function PreviewSingleBlock({
  block,
  dropCap = false,
}: {
  block: TryBlock;
  dropCap?: boolean;
}) {
  if (block.type === "text") {
    if (!block.text.trim()) return null;
    const paragraphs = block.text.split(/\n{2,}/).filter(Boolean);
    return (
      <div
        className={`try-story-preview__text${
          dropCap ? " try-story-preview__text--dropcap" : ""
        }`}
      >
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    );
  }
  if (block.type === "audio") {
    const bars = block.waveform || [];
    const src = block.uploadedUrl || block.previewUrl || undefined;
    return (
      <PreviewAudioPill
        src={src}
        bars={bars}
        duration={block.duration || 0}
      />
    );
  }
  return null;
}

function PlayGlyph({ playing }: { playing?: boolean }) {
  if (playing) {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="#EF9849">
        <rect x="7" y="5" width="4" height="14" rx="1" />
        <rect x="13" y="5" width="4" height="14" rx="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="#EF9849">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

// Single audio pill with a working play/pause (toggles a hidden <audio>
// element) — no duplicated native controls bar. The waveform is purely
// decorative; playback state comes from a React ref + state.
function PreviewAudioPill({
  src,
  bars,
  duration,
}: {
  src: string | undefined;
  bars: number[];
  duration: number;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  function toggle() {
    const el = audioRef.current;
    if (!el || !src) return;
    if (el.paused) {
      void el.play();
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  }

  return (
    <div className="try-story-preview__audio">
      <button
        type="button"
        className="try-story-preview__play"
        onClick={toggle}
        disabled={!src}
        aria-label={playing ? "Pause" : "Play"}
      >
        <PlayGlyph playing={playing} />
      </button>
      <TryWaveform
        levels={bars}
        color="#EF9849"
        maxWidth={360}
        maxBarHeight={30}
      />
      <span className="try-story-preview__clock">
        {formatClock(duration * 1000)}
      </span>
      {src && (
        <audio
          ref={audioRef}
          src={src}
          onEnded={() => setPlaying(false)}
          preload="metadata"
          hidden
        />
      )}
    </div>
  );
}

// Print layout — mirrors the mobile pdf-lib generator at
// src/utils/buildStoryPdf.js:799-1001. Uses pt units + figma top-down
// coords so a print-to-PDF export lands pixel-identical to the mobile
// album export (per-story page, minus the album cover page which /try
// doesn't produce). Letter page (612×792pt), cream bg, polaroid cover
// at the top, title + author chip below, body at y=465, footer at y=751.
function PrintLayout({
  title,
  date,
  location,
  coverUri,
  music,
  blocks,
}: {
  title: string;
  date: string | null;
  location: { formattedAddress: string | null; city: string | null } | null;
  coverUri: string | null;
  music: { trackName: string; artistName: string; artworkUrl: string } | null;
  blocks: TryBlock[];
}) {
  const dateChip = date ? formatDate(date) : "";
  const locationText =
    location?.formattedAddress || location?.city || "";

  // Pack the body blocks into rows (two-up tiles for consecutive
  // image/video blocks), then chunk the rows into pages based on their
  // approximate pt heights. First page has a 275pt body (cover + title
  // + chip eat the rest); continuation pages have ~660pt of body.
  const rows = packBodyRows(blocks);
  const pages = paginateRows(rows, !!music);

  return (
    <>
      {pages.map((page, pageIdx) => (
        <article className="try-print" aria-hidden key={pageIdx}>
          {pageIdx === 0 ? (
            <>
              {/* Cover polaroid (matte + shadow + photo) */}
              <div className="try-print__cover-shadow" />
              <div className="try-print__cover-matte">
                <div className="try-print__cover-slot">
                  {coverUri ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={coverUri}
                      alt=""
                      className="try-print__cover-photo"
                      crossOrigin="anonymous"
                    />
                  ) : null}
                </div>
              </div>

              {/* Title + story-count pill */}
              {title ? <h1 className="try-print__title">{title}</h1> : null}
              <span className="try-print__count-pill">
                {pageIdx + 1}/{pages.length}
              </span>

              {/* Author chip */}
              <div className="try-print__chip">
                <div className="try-print__avatar" aria-hidden />
                <div className="try-print__chip-meta">
                  <div className="try-print__chip-name">You</div>
                  {(dateChip || locationText) && (
                    <div className="try-print__chip-date">
                      {[dateChip, locationText].filter(Boolean).join(" · ")}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}

          {/* Body column — first page starts at y=465, continuation pages
              at y=80 for the extra real estate. */}
          <div
            className={`try-print__body${
              pageIdx > 0 ? " try-print__body--continuation" : ""
            }`}
          >
            {page.rows.map((row, i) =>
              row.kind === "tile" ? (
                <div key={i} className="try-print__tile-row">
                  {row.blocks.map((b) => (
                    <PrintTile key={b.id} block={b} />
                  ))}
                  {row.blocks.length === 1 && (
                    <div className="try-print__tile try-print__tile--empty" />
                  )}
                </div>
              ) : (
                <PrintSingleBlock key={row.block.id} block={row.block} />
              )
            )}

            {page.music && music && (
              <div className="try-print__music">
                {music.artworkUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="try-print__music-art"
                    src={music.artworkUrl}
                    alt=""
                    crossOrigin="anonymous"
                  />
                )}
                <div className="try-print__music-meta">
              <div className="try-print__music-track">{music.trackName}</div>
              <div className="try-print__music-artist">{music.artistName}</div>
            </div>
          </div>
        )}
      </div>

          {/* Footer — hairline + logo + page number. The wordmark is
              inlined directly (not an <img src>) because Chrome's print
              engine can skip external SVGs that haven't finished loading
              when print fires. */}
          <footer className="try-print__footer">
            <EpochLagLogo />
            <span className="try-print__pageno">
              {String(pageIdx + 1).padStart(2, "0")}
            </span>
          </footer>
        </article>
      ))}
    </>
  );
}

// Rough-per-block height estimates (pt). Conservative upper bounds so
// anything that MIGHT overflow lands on the next page. Mirrors what
// mobile's `ensureRoom(ctx, lineH)` checks before drawing each block.
const FIRST_PAGE_BODY_PT = 275; // 740 - 465, matches mobile BODY_BOTTOM_LIMIT
const CONT_PAGE_BODY_PT = 660;  // y=80..y=740 on continuation pages
const TILE_ROW_PT = 227;        // 215 image + ~12 gap
const AUDIO_PT = 54;            // 44 pill + 10 gap
const MUSIC_PT = 60;            // artwork + meta + top divider gap
const TEXT_LINE_PT = 14;
const TEXT_PARA_GAP_PT = 10;
const CHARS_PER_LINE = 70; // ~452pt / 10pt Mont Medium

function rowHeight(row: Row): number {
  if (row.kind === "tile") return TILE_ROW_PT;
  const b = row.block;
  if (b.type === "audio") return AUDIO_PT;
  if (b.type === "text") {
    const paragraphs = b.text.split(/\n{2,}/).filter(Boolean);
    let h = 0;
    for (const p of paragraphs) {
      const lines = Math.max(1, Math.ceil(p.length / CHARS_PER_LINE));
      h += lines * TEXT_LINE_PT;
      h += TEXT_PARA_GAP_PT;
    }
    return h;
  }
  return 40; // fallback
}

type PageChunk = { rows: Row[]; music: boolean };

function paginateRows(rows: Row[], hasMusic: boolean): PageChunk[] {
  const pages: PageChunk[] = [];
  let current: Row[] = [];
  let used = 0;
  let pageIndex = 0;

  const budget = () =>
    pageIndex === 0 ? FIRST_PAGE_BODY_PT : CONT_PAGE_BODY_PT;

  const flush = () => {
    pages.push({ rows: current, music: false });
    current = [];
    used = 0;
    pageIndex += 1;
  };

  for (const row of rows) {
    const h = rowHeight(row);
    if (used + h > budget()) flush();
    current.push(row);
    used += h;
  }

  // Music sits at the bottom of the LAST page; if it doesn't fit, push
  // a new page for it.
  if (hasMusic) {
    if (used + MUSIC_PT > budget()) flush();
    pages.push({ rows: current, music: true });
    current = [];
    used = 0;
  } else {
    pages.push({ rows: current, music: false });
  }

  // Drop empty trailing flushes.
  return pages.filter((p, i) => p.rows.length > 0 || p.music || i === 0);
}

type Row =
  | { kind: "tile"; blocks: Array<Extract<TryBlock, { type: "image" | "video" }>> }
  | { kind: "single"; block: TryBlock };

function packBodyRows(blocks: TryBlock[]): Row[] {
  const rows: Row[] = [];
  let pending: Array<Extract<TryBlock, { type: "image" | "video" }>> = [];
  const flush = () => {
    if (pending.length) {
      rows.push({ kind: "tile", blocks: pending });
      pending = [];
    }
  };
  for (const b of blocks) {
    if (b.type === "image" || b.type === "video") {
      pending.push(b);
      if (pending.length === 2) flush();
    } else {
      flush();
      rows.push({ kind: "single", block: b });
    }
  }
  flush();
  return rows;
}

function PrintTile({
  block,
}: {
  block: Extract<TryBlock, { type: "image" | "video" }>;
}) {
  const src = block.uploadedUrl || block.previewUrl;
  return (
    <div
      className={`try-print__tile${
        block.type === "video" ? " try-print__tile--video" : ""
      }`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" crossOrigin="anonymous" />
      ) : null}
      {block.type === "video" && <div className="try-print__play-overlay" />}
    </div>
  );
}

function PrintSingleBlock({ block }: { block: TryBlock }) {
  if (block.type === "text") {
    if (!block.text.trim()) return null;
    const paragraphs = block.text.split(/\n{2,}/).filter(Boolean);
    return (
      <div className="try-print__text">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    );
  }
  if (block.type === "audio") {
    const bars = waveformBars(96);
    return (
      <div className="try-print__audio">
        <div className="try-print__audio-clock">
          {formatClock((block.duration || 0) * 1000)}
        </div>
        <div className="try-print__audio-wave" aria-hidden>
          {bars.map((h, i) => (
            <span
              key={i}
              className={`try-print__audio-bar${
                i < 48 ? " try-print__audio-bar--played" : ""
              }`}
              style={{ height: `${h * 100}%` }}
            />
          ))}
        </div>
      </div>
    );
  }
  // Shouldn't happen — image/video land in tile rows via packBodyRows.
  return null;
}

// Inlined "epoch lag" wordmark + concentric ring, sourced from
// /public/home/logo-dark.svg. Keeping it inline (vs <img src>) so the
// browser's print renderer always has the glyph geometry in the DOM at
// print time — external <img> can fail to paint on Save-as-PDF.
function EpochLagLogo() {
  return (
    <svg
      className="try-print__logo"
      viewBox="0 0 172 30"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="epoch lag"
    >
      <path
        d="M12.7993 27.2125C19.8681 27.2125 25.5985 21.6015 25.5985 14.68C25.5985 7.75847 19.8681 2.14746 12.7993 2.14746C5.73043 2.14746 0 7.75847 0 14.68C0 21.6015 5.73043 27.2125 12.7993 27.2125Z"
        fill="#FCD6A5"
      />
      <path
        d="M12.7975 23.4521C17.7446 23.4521 21.7551 19.5252 21.7551 14.6811C21.7551 9.83704 17.7446 5.91016 12.7975 5.91016C7.85031 5.91016 3.83984 9.83704 3.83984 14.6811C3.83984 19.5252 7.85031 23.4521 12.7975 23.4521Z"
        fill="#EF9849"
      />
      <path
        d="M12.8006 19.8134C15.6957 19.8134 18.0426 17.5154 18.0426 14.6806C18.0426 11.8459 15.6957 9.54785 12.8006 9.54785C9.90552 9.54785 7.55859 11.8459 7.55859 14.6806C7.55859 17.5154 9.90552 19.8134 12.8006 19.8134Z"
        fill="#D95F3B"
      />
      <path
        d="M50.4039 15.1734C50.7842 14.679 51.4307 15.3255 51.2026 15.7439C49.9476 17.9876 47.3997 19.5468 44.4714 19.5468C40.2502 19.5468 36.8656 16.3903 36.8656 12.5114C36.8656 8.63243 40.2122 5.47602 44.7757 5.47602C47.7419 5.47602 50.9363 7.49156 50.9363 10.0015C50.9363 12.4734 48.5025 14.4889 45.5362 14.4889C44.5475 14.4889 43.6728 14.2607 42.8742 13.9185C43.2545 15.1734 44.0911 16.2382 45.6123 16.6946C47.0194 17.0749 49.3391 16.5805 50.4039 15.1734ZM44.5855 6.54083C43.977 6.54083 42.7221 7.71973 42.7221 10.1536C42.7221 12.1691 43.6728 13.4241 44.5855 13.4241C45.6123 13.4241 46.3348 11.8649 46.3348 10.0015C46.3348 8.10002 45.6123 6.54083 44.5855 6.54083ZM61.6382 5.47602C65.7834 5.51405 69.168 8.63243 69.168 12.5114C69.168 16.3903 65.7454 19.5468 61.5622 19.5468C60.6115 19.5468 59.7368 19.3566 58.9002 19.0904C59.0523 22.2088 59.5467 24.7567 60.4974 25.7075C60.8777 26.0877 60.9157 26.6582 60.1171 26.6582H52.4352C52.0549 26.6582 51.9028 26.1638 52.2831 25.8596C53.6141 24.8708 53.8423 24.0342 53.8423 22.6271V12.3212C53.8423 10.9142 53.6141 10.0775 52.2831 9.05075C51.9028 8.74652 52.0549 8.29017 52.4352 8.29017C56.086 8.29017 57.417 5.47602 61.5622 5.47602H61.6382ZM61.5622 18.4819C62.7791 18.4819 63.7679 15.7819 63.7679 12.5114C63.7679 9.20287 62.7791 6.54083 61.5622 6.54083C60.3453 6.54083 59.3565 9.20287 59.3565 12.5114C59.3565 15.7819 60.3453 18.4819 61.5622 18.4819ZM77.6354 5.47602C81.8186 5.47602 85.2032 8.63243 85.2032 12.5114C85.2032 16.3903 81.8186 19.5468 77.6354 19.5468C73.4142 19.5468 70.0296 16.3903 70.0296 12.5114C70.0296 8.63243 73.4142 5.47602 77.6354 5.47602ZM77.6354 18.4819C78.8143 18.4819 79.803 15.7819 79.803 12.5114C79.803 9.20287 78.8143 6.54083 77.6354 6.54083C76.4185 6.54083 75.4297 9.20287 75.4297 12.5114C75.4297 15.7819 76.4185 18.4819 77.6354 18.4819ZM94.5509 6.54083C92.4593 6.54083 89.7592 15.2114 94.9312 16.6946C96.3382 17.0749 98.658 16.5805 99.7228 15.1734C100.103 14.679 100.75 15.3255 100.521 15.7439C99.2665 17.9876 96.7185 19.5468 93.7903 19.5468C89.5691 19.5468 86.1845 16.3903 86.1845 12.5114C86.1845 8.63243 89.5691 5.47602 93.7903 5.47602C96.6805 5.47602 99.0003 6.57886 100.445 9.16484C101.928 11.7888 96.1861 14.2227 95.9199 11.4466C95.6917 8.67046 95.8439 6.54083 94.5509 6.54083ZM119.561 18.7481C119.98 19.0524 119.828 19.5468 119.447 19.5468H111.88C111.081 19.5468 111.119 18.9383 111.461 18.596C113.933 16.3903 112.792 7.07324 110.168 7.07324C109.484 7.07324 108.495 7.90988 107.772 9.39301C107.772 13.9945 108.381 17.9115 109.294 18.596C109.674 18.9003 109.712 19.5468 108.875 19.5468H101.346C100.965 19.5468 100.813 19.0524 101.193 18.7481C102.524 17.7594 102.753 16.9228 102.753 15.5157V6.95915C102.753 5.55208 102.524 4.71544 101.193 3.72669C100.813 3.42245 100.965 2.96611 101.346 2.96611C104.996 2.96611 106.67 0.456193 108.077 0.189989C108.875 -0.000156164 108.533 0.646338 108.457 1.14071C108.077 3.15625 107.887 5.28588 107.811 7.37747C108.647 6.31266 109.788 5.47602 111.271 5.47602C115.416 5.47602 118.002 8.82258 118.002 13.0058V15.5157C118.002 16.9228 118.268 17.7594 119.561 18.7481ZM135.401 18.596C135.782 18.9003 135.82 19.5468 134.983 19.5468H127.453C127.073 19.5468 126.921 19.0524 127.301 18.7481C128.632 17.7594 128.86 16.9228 128.86 15.5157V6.95915C128.86 5.55208 128.632 4.71544 127.301 3.72669C126.921 3.42245 127.073 2.96611 127.453 2.96611C131.104 2.96611 132.777 0.456193 134.185 0.189989C134.983 -0.000156164 134.641 0.646338 134.565 1.14071C133.234 8.40426 133.994 17.5312 135.401 18.596ZM151.57 18.7481C151.95 19.0524 151.836 19.5468 151.418 19.5468H147.539C145.485 19.5468 144.687 17.7214 144.687 17.7214C143.85 18.8242 142.481 19.5468 140.96 19.5468C138.412 19.5468 136.32 17.5312 136.32 15.0593C136.32 12.5874 138.412 10.5719 140.96 10.5719C142.481 10.5719 143.85 11.2945 144.687 12.3973V11.2564C144.687 9.05075 143.85 6.54083 142.481 6.54083C141.911 6.54083 141.911 7.45353 142.367 8.44228C143.166 10.3057 137.461 11.0663 137.461 8.8606C137.461 7.22536 139.363 5.47602 142.861 5.47602C146.93 5.47602 150.011 8.29017 150.011 12.3973V15.5157C150.011 16.9228 150.239 17.7594 151.57 18.7481ZM142.633 17.4932C143.698 17.4932 144.535 16.3903 144.535 15.0593C144.535 13.7283 143.698 12.6255 142.633 12.6255C141.606 12.6255 140.77 13.7283 140.77 15.0593C140.77 16.3903 141.606 17.4932 142.633 17.4932ZM165.58 17.4932C171.589 20.6876 166.569 29.1681 159.686 29.1681C154.856 29.1681 151.205 26.5821 150.179 23.768C148.81 20.0411 156.948 19.3186 156.263 22.3989C155.465 26.0877 160.18 28.8639 163.109 27.723C166.341 26.5061 164.44 19.9651 158.279 19.2045C156.111 18.9383 154.172 19.4327 153.677 17.8735C153.449 17.265 154.21 16.3523 155.008 15.7058C152.879 14.679 151.51 13.0058 151.51 11.1043C151.51 8.02396 155.237 5.47602 159.838 5.47602C160.561 5.47602 161.283 5.55208 161.968 5.66617C162.348 3.99289 164.173 2.54779 166.303 2.62385C168.813 2.73793 168.623 6.27463 166.569 5.9704C165.162 5.74222 163.679 5.43799 162.956 5.89434C165.999 6.73098 168.166 8.74652 168.166 11.1043C168.166 14.2227 164.44 16.7706 159.838 16.7706C158.545 16.7706 157.328 16.5425 156.263 16.2002C155.731 16.6185 155.275 17.0368 155.655 17.4932C156.682 18.8242 162.424 15.8199 165.58 17.4932ZM159.838 6.54083C158.621 6.54083 157.632 8.5944 157.632 11.1043C157.632 13.6523 158.621 15.7058 159.838 15.7058C161.055 15.7058 162.044 13.6523 162.044 11.1043C162.044 8.5944 161.055 6.54083 159.838 6.54083Z"
        fill="#232323"
      />
    </svg>
  );
}

// Deterministic pseudo-random waveform matching the mobile generator
// (src/utils/buildStoryPdf.js — sin-based seed, 0.2–0.95 of half-height).
function waveformBars(count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    const r = v - Math.floor(v);
    return 0.2 + r * 0.75;
  });
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
