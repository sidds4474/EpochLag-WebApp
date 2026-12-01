"use client";

// Invite to Epoch Lag — modal sheet ported from the mobile app's
// InviteToEpochLagSheet. Opens from the Add Connection sheet's
// "Invite contact to join Epoch Lag" CTA (and reusable elsewhere).
//
// Key mobile-parity decisions (see the design doc pasted into the
// chat / git log):
//   • Caption message is FIXED — no sharer name, no referral code,
//     no note interpolation. Note is baked into the InviteCard PNG.
//   • The "3 dots" in the Figma spec are 3 color swatches, NOT a
//     3-card carousel. One card, three palettes (navy / orange /
//     light), default navy.
//   • No backend calls. Monetization is off, so no referral code
//     fetch. Share is PNG + fixed caption via navigator.share, with
//     per-channel URL-scheme fallbacks for browsers without Web
//     Share Level 2.

import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { toBlob } from "html-to-image";
import { toast } from "react-hot-toast";
import { useAuth } from "../../lib/auth/AuthProvider";
import Avatar from "../Avatar";

type Props = {
  open: boolean;
  onClose: () => void;
};

const NOTE_LIMIT = 150;

const IOS_STORE_URL = "https://apps.apple.com/us/app/epoch-lag/id6745345209";
const ANDROID_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.epoch.epochlag";

const INVITE_HEADLINE =
  "Join me on Epoch Lag - a wonderful platform and great way to " +
  "privately share stories and memories.";

// Mobile parity: caption message is a fixed body + store links. No
// referral code, no sharer name interpolation — the recipient's chat
// context already tells them who it's from, and the user-typed note
// lives inside the attached PNG.
const CAPTION_MESSAGE =
  INVITE_HEADLINE +
  `\n\nDownload on the App Store: ${IOS_STORE_URL}` +
  `\n\nDownload on Google Play: ${ANDROID_STORE_URL}`;

type PaletteKey = "navy" | "orange" | "light";

const PALETTE: Record<
  PaletteKey,
  {
    bg: string;
    fg: string;
    subFg: string;
    chipBg: string;
    chipFg: string;
    shadow: string;
  }
> = {
  navy: {
    bg: "#232323",
    fg: "#FFFFFF",
    subFg: "rgba(255,255,255,0.85)",
    chipBg: "rgba(255,255,255,0.10)",
    chipFg: "#FFFFFF",
    shadow: "#232323",
  },
  orange: {
    bg: "#EF9849",
    fg: "#FFFFFF",
    subFg: "rgba(255,255,255,0.90)",
    chipBg: "#232323",
    chipFg: "#FFFFFF",
    shadow: "#EF9849",
  },
  light: {
    bg: "#FFFFFF",
    fg: "#232323",
    subFg: "rgba(9,46,74,0.75)",
    chipBg: "#F1F1F1",
    chipFg: "#232323",
    shadow: "#232323",
  },
};

const COLOR_OPTIONS: { key: PaletteKey; swatch: string }[] = [
  { key: "orange", swatch: "#EF9849" },
  { key: "navy", swatch: "#232323" },
  { key: "light", swatch: "#FFFFFF" },
];

export default function InviteToEpochLagSheet({ open, onClose }: Props) {
  const { user } = useAuth();
  const [color, setColor] = useState<PaletteKey>("navy");
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [sharing, setSharing] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Mobile parity: color + note reset to defaults when the sheet
  // reopens — each session is a blank slate.
  useEffect(() => {
    if (!open) {
      setColor("navy");
      setNote("");
      setShowNote(false);
      setShowColors(false);
      setSharing(false);
    }
  }, [open]);

  // Lock scroll + ESC-to-close while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const sharerName = user?.firstName?.trim() || "A friend";

  const capturePng = useCallback(async (): Promise<File | null> => {
    if (!cardRef.current) return null;
    try {
      const blob = await toBlob(cardRef.current, {
        quality: 1,
        pixelRatio: 2,
        cacheBust: true,
      });
      if (!blob) return null;
      return new File([blob], "invite.png", { type: "image/png" });
    } catch {
      return null;
    }
  }, []);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(CAPTION_MESSAGE);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  async function shareViaOs(channel: "whatsapp" | "messenger" | "sms" | "more") {
    if (sharing) return;
    setSharing(true);
    try {
      const file = await capturePng();
      // Web Share Level 2 — mobile Safari + Chrome. Attaches PNG +
      // caption to whatever the user picks from the share sheet.
      if (
        file &&
        typeof navigator !== "undefined" &&
        navigator.canShare?.({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            text: CAPTION_MESSAGE,
            title: "Invite to Epoch Lag",
          });
        } catch (err) {
          // AbortError = user dismissed the share sheet. Not a real
          // failure — swallow it so no toast fires.
          if ((err as Error)?.name !== "AbortError") throw err;
        }
        return;
      }
      // Fallback: per-channel URL schemes. No image attachment is
      // possible via these schemes (browser constraint), so caption-
      // only. Match the mobile UX as closely as possible.
      const text = encodeURIComponent(CAPTION_MESSAGE);
      if (channel === "whatsapp") {
        window.open(`https://wa.me/?text=${text}`, "_blank", "noopener");
      } else if (channel === "messenger") {
        // Messenger's web deep-link is `fb-messenger://share?link=` on
        // mobile only; desktop has no reliable chooser. Fall back to
        // opening a prefilled WhatsApp-style text link via m.me isn't
        // possible without an app ID — toast + copy instead so the
        // user can paste into Messenger manually.
        try {
          await navigator.clipboard.writeText(CAPTION_MESSAGE);
          toast.success("Invite copied — paste into Messenger");
        } catch {
          toast.error("Messenger share isn't available on this browser");
        }
      } else if (channel === "sms") {
        window.location.href = `sms:?body=${text}`;
      } else {
        // "More" — clipboard fallback so the user has SOMETHING to
        // paste wherever they want.
        try {
          await navigator.clipboard.writeText(CAPTION_MESSAGE);
          toast.success("Invite copied to clipboard");
        } catch {
          toast.error("Sharing isn't supported here");
        }
      }
    } catch {
      toast.error("Couldn't share the invite");
    } finally {
      setSharing(false);
    }
  }

  const palette = PALETTE[color];
  // Portal to document.body so the sheet isn't a DOM child of the
  // Add Connection sheet (whose own backdrop calls onClose on any
  // bubbling click — which would close THIS sheet whenever the user
  // tapped a color swatch or the note input).
  if (typeof document === "undefined") return null;
  // React portals preserve the React component tree, so synthetic
  // events bubble up to the Add Connection sheet's backdrop handler
  // (which calls onClose) — stop propagation at the root of both the
  // backdrop and the panel so taps inside this sheet only reach THIS
  // sheet's handlers.
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return createPortal(
    <div onClick={stop} onMouseDown={stop} onPointerDown={stop}>
      {/* Backdrop */}
      <div
        aria-hidden
        onClick={onClose}
        className={`fixed inset-0 z-[70] bg-black/40 transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />
      {/* Panel — bottom sheet on mobile, right drawer on desktop */}
      <div
        role="dialog"
        aria-label="Invite to Epoch Lag"
        aria-modal="true"
        className={`fixed z-[71] bg-white shadow-[-8px_0_32px_rgba(0,0,0,0.12)] flex flex-col transition-transform duration-300 ease-out
          left-0 right-0 bottom-0 rounded-t-[24px] max-h-[85svh]
          md:left-auto md:right-0 md:top-0 md:bottom-0 md:rounded-t-none md:rounded-l-[24px] md:w-[460px] md:max-h-none md:h-full
          ${
            open
              ? "translate-y-0 md:translate-x-0"
              : "translate-y-full md:translate-y-0 md:translate-x-full"
          }`}
      >
        {/* Mobile drag handle */}
        <div className="md:hidden flex justify-center pt-[10px] pb-[6px]">
          <span className="w-[40px] h-[4px] rounded-full bg-black/[0.2]" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between px-[24px] pt-[12px] md:pt-[28px] pb-[8px]">
          <h2 className="font-ivy text-[#2B2B2B] text-[22px] md:text-[26px] leading-tight">
            Invite to Epoch Lag
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer w-[32px] h-[32px] rounded-full bg-[#EDEDED] hover:bg-black/[0.08] flex items-center justify-center text-primary-blue transition-colors"
          >
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none">
              <path
                d="M6 6l12 12M18 6l-12 12"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-hide px-[24px] pb-[24px]">
          {/* Card preview */}
          <div className="mt-[8px] flex justify-center">
            <InviteCard
              ref={cardRef}
              sharerName={sharerName}
              sharerUser={
                user
                  ? {
                      firstName: user.firstName ?? "",
                      profilePicture: user.profilePicture ?? null,
                    }
                  : null
              }
              note={note}
              palette={palette}
            />
          </div>

          {/* Color swatches — the "3 dots" in the Figma spec. */}
          <div className="mt-[14px] flex justify-center gap-[10px]">
            {COLOR_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                aria-label={`Use ${opt.key} palette`}
                onClick={() => setColor(opt.key)}
                className={`cursor-pointer w-[18px] h-[18px] rounded-full border transition-transform ${
                  color === opt.key
                    ? "border-[#2B2B2B] scale-110"
                    : "border-black/10 hover:scale-105"
                }`}
                style={{ backgroundColor: opt.swatch }}
              />
            ))}
          </div>

          {/* Add note row */}
          <div className="mt-[24px]">
            <div className="bg-[#EDEDED] rounded-[18px] px-[16px] py-[12px]">
              <div className="flex items-start gap-[10px]">
                <textarea
                  value={note}
                  onChange={(e) =>
                    setNote(e.target.value.slice(0, NOTE_LIMIT))
                  }
                  onFocus={() => setShowNote(true)}
                  placeholder="Add note"
                  rows={2}
                  className="flex-1 bg-transparent border-0 outline-none resize-none font-montserrat text-primary-blue text-[14px] placeholder:text-primary-blue/50"
                />
                <PencilGlyph />
              </div>
              {(showNote || note.length > 0) && (
                <p className="mt-[4px] text-right font-montserrat text-primary-blue/50 text-[11px]">
                  {note.length}/{NOTE_LIMIT}
                </p>
              )}
            </div>
          </div>

          {/* Share outside the app */}
          <p className="mt-[24px] font-montserrat text-primary-blue/70 text-[13px]">
            Share outside the app
          </p>
          <div className="mt-[14px] grid grid-cols-5 gap-[10px]">
            <SocialChip
              label="Copy Link"
              onTap={handleCopyLink}
              disabled={sharing}
            >
              <CopyLinkGlyph />
            </SocialChip>
            <SocialChip
              label="Whatsapp"
              bg="#25D366"
              onTap={() => shareViaOs("whatsapp")}
              disabled={sharing}
              ringColor="#25D366"
            >
              <WhatsappGlyph />
            </SocialChip>
            <SocialChip
              label="Messenger"
              bg="linear-gradient(135deg,#00B2FF,#006AFF,#7A2FFA,#FF3A6C)"
              onTap={() => shareViaOs("messenger")}
              disabled={sharing}
            >
              <MessengerGlyph />
            </SocialChip>
            <SocialChip
              label="Message"
              bg="#34C759"
              onTap={() => shareViaOs("sms")}
              disabled={sharing}
            >
              <MessageGlyph />
            </SocialChip>
            <SocialChip
              label="More"
              onTap={() => shareViaOs("more")}
              disabled={sharing}
            >
              <MoreGlyph />
            </SocialChip>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// --- InviteCard ---------------------------------------------------------

type InviteCardProps = {
  sharerName: string;
  sharerUser: { firstName: string; profilePicture: string | null } | null;
  note: string;
  palette: (typeof PALETTE)[PaletteKey];
};

// Fixed 300px width so the html-to-image snapshot renders the same
// dimensions regardless of viewport — matches the mobile capture spec.
const InviteCard = forwardRef<HTMLDivElement, InviteCardProps>(
  ({ sharerName, sharerUser, note, palette }, ref) => (
    <div
      ref={ref}
      style={{
        backgroundColor: palette.bg,
        color: palette.fg,
        width: 300,
        borderRadius: 20,
        padding: "16px 18px 20px",
        boxShadow: `0 0 20px ${palette.shadow}66`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {sharerUser ? (
          <Avatar user={sharerUser} size={28} />
        ) : (
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 999,
              backgroundColor: palette.chipBg,
            }}
          />
        )}
        <span
          style={{
            color: palette.fg,
            fontSize: 13,
            fontWeight: 500,
            fontFamily: "var(--font-montserrat), sans-serif",
          }}
        >
          {sharerName} invited you
        </span>
      </div>
      {note.trim().length > 0 && (
        <p
          style={{
            color: palette.subFg,
            fontSize: 13,
            lineHeight: "18px",
            marginTop: 14,
            fontFamily: "var(--font-montserrat), sans-serif",
          }}
        >
          {note}
        </p>
      )}
      <p
        style={{
          color: palette.fg,
          fontSize: 15,
          fontWeight: 700,
          lineHeight: "20px",
          marginTop: 14,
          fontFamily: "var(--font-montserrat), sans-serif",
        }}
      >
        {INVITE_HEADLINE}
      </p>
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          backgroundColor: palette.chipBg,
          padding: "6px 12px",
          borderRadius: 12,
          marginTop: 18,
        }}
      >
        <PeachRing size={16} />
        <span
          style={{
            color: palette.chipFg,
            fontSize: 12,
            fontWeight: 600,
            fontFamily: "var(--font-montserrat), sans-serif",
          }}
        >
          Epoch Lag
        </span>
      </div>
    </div>
  ),
);
InviteCard.displayName = "InviteCard";

// --- Glyphs -------------------------------------------------------------

function PencilGlyph() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 20h4L18.5 9.5a2.121 2.121 0 0 0-3-3L5 17v3z"
        stroke="#092E4A"
        strokeOpacity={0.6}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Official Epoch Lag mark — three concentric filled rings. Inlined
// (rather than <Image src={logo}>) so the InviteCard rasterizes
// cleanly through html-to-image without hitting the Next/image
// pipeline, and so the swatch stays crisp at the 300px capture
// size regardless of browser DPR.
function PeachRing({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M11.6435 23.3376C18.074 23.3376 23.2869 18.1133 23.2869 11.6688C23.2869 5.22431 18.074 0 11.6435 0C5.21296 0 0 5.22431 0 11.6688C0 18.1133 5.21296 23.3376 11.6435 23.3376Z"
        fill="#FCD6A5"
      />
      <path
        d="M11.6434 19.835C16.1438 19.835 19.7921 16.1788 19.7921 11.6685C19.7921 7.15833 16.1438 3.50208 11.6434 3.50208C7.14294 3.50208 3.49463 7.15833 3.49463 11.6685C3.49463 16.1788 7.14294 19.835 11.6434 19.835Z"
        fill="#EF9849"
      />
      <path
        d="M11.6436 16.4481C14.2773 16.4481 16.4123 14.3084 16.4123 11.669C16.4123 9.02966 14.2773 6.89001 11.6436 6.89001C9.00999 6.89001 6.875 9.02966 6.875 11.669C6.875 14.3084 9.00999 16.4481 11.6436 16.4481Z"
        fill="#D95F3B"
      />
    </svg>
  );
}

function CopyLinkGlyph() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M14 10a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"
        stroke="#092E4A"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WhatsappGlyph() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413" />
    </svg>
  );
}

function MessengerGlyph() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.34.27.55l.05 1.78c.02.57.6.94 1.12.71l1.98-.87c.16-.07.34-.09.51-.04 1.15.31 2.37.48 3.63.48 5.64 0 10-4.13 10-9.7S17.64 2 12 2zm5.99 7.42l-2.94 4.66c-.47.74-1.47.93-2.18.4l-2.34-1.75a.6.6 0 00-.72 0l-3.16 2.4c-.42.32-.97-.18-.68-.62l2.94-4.66c.47-.74 1.47-.93 2.18-.4l2.34 1.75a.6.6 0 00.72 0l3.16-2.4c.42-.32.97.18.68.62z" />
    </svg>
  );
}

function MessageGlyph() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.486 2 2 5.582 2 10c0 2.128 1.028 4.084 2.708 5.53L4 21l5.53-2.708C10.412 18.42 11.19 18.5 12 18.5c5.514 0 10-3.582 10-8s-4.486-8.5-10-8.5z" />
    </svg>
  );
}

function MoreGlyph() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="#092E4A" aria-hidden>
      <circle cx={5} cy={12} r={2} />
      <circle cx={12} cy={12} r={2} />
      <circle cx={19} cy={12} r={2} />
    </svg>
  );
}

// --- SocialChip ---------------------------------------------------------

function SocialChip({
  label,
  bg,
  onTap,
  disabled,
  children,
}: {
  label: string;
  bg?: string;
  onTap: () => void;
  disabled?: boolean;
  children: ReactNode;
  ringColor?: string;
}) {
  const colored = Boolean(bg);
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={disabled}
      className="flex flex-col items-center gap-[6px] cursor-pointer disabled:opacity-60"
    >
      <span
        className="w-[48px] h-[48px] rounded-full flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.10)] hover:opacity-90 transition-opacity"
        style={{
          background: bg ?? "#FFFFFF",
          border: colored ? "none" : "1px solid #E5E5E5",
          color: colored ? "#FFFFFF" : "#092E4A",
        }}
      >
        {children}
      </span>
      <span className="font-montserrat text-primary-blue/70 text-[11px] text-center">
        {label}
      </span>
    </button>
  );
}
