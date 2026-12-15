"use client";

import { useCallback, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";

import TryShell from "./TryShell";
import { useTryDraftGuard } from "./useTryDraftGuard";
import { useAppDispatch, useAppSelector } from "../../lib/onboarding/store";
import {
  setTitle as setTitleAction,
  setDate as setDateAction,
  setLocation as setLocationAction,
  setCoverUri as setCoverUriAction,
} from "../../lib/onboarding/store/slices/createALagSlice";
import { useAnonMediaUpload } from "../../lib/onboarding/upload/useAnonMediaUpload";
import { makeBlockId } from "./tryBlocks";
import {
  DateModal,
  LocationModal,
  type LocationValue,
} from "../../app/(app)/(dashboard)/new-story/pickers";

export default function TryDetails() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { startUpload } = useAnonMediaUpload();
  // Run the freshness guard here too so a visitor who lands directly on
  // /try/details (bookmark, back-button, deep link) still gets their
  // previous session's content wiped. The hook no-ops on same-session
  // remounts, so navigating within /try doesn't re-wipe.
  useTryDraftGuard();

  const title = useAppSelector((s) => s.createALag.title);
  const date = useAppSelector((s) => s.createALag.date);
  const location = useAppSelector((s) => s.createALag.location);
  const coverUri = useAppSelector((s) => s.createALag.coverUri);

  const [dateOpen, setDateOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);

  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const handleCoverPick = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      const id = makeBlockId("cover");
      const previewUrl = URL.createObjectURL(file);
      dispatch(setCoverUriAction({ uri: previewUrl, mediaId: id }));

      void startUpload({
        file,
        mimeType: file.type,
        category: "cover",
        mediaId: id,
        onDone: (res: unknown) => {
          const url = pickUploadedUrl(res);
          if (url) dispatch(setCoverUriAction({ uri: url, mediaId: id }));
        },
      });
    },
    [dispatch, startUpload]
  );

  return (
    <TryShell>
      <section className="try-page try-page--details">
        <div className="try-details__header">
          <h1 className="try-title">Create your first story</h1>
          <p className="try-subtitle">
            Add some finishing touches to your story and click preview to see
            it all come together.
          </p>
        </div>

        <div className="try-details__grid">
          <div className="try-details__left">
            <input
              type="text"
              className="try-title-input"
              value={title}
              onChange={(e) => dispatch(setTitleAction(e.target.value))}
              placeholder="Title Your Story"
              aria-label="Story title"
            />

            <div className="try-chip-stack">
              <ChipButton
                filled={!!location?.formattedAddress || !!location?.city}
                onClick={() => setLocationOpen(true)}
              >
                <LocationIcon />
                <span>
                  {location?.city ||
                    location?.formattedAddress ||
                    "Add Location"}
                </span>
              </ChipButton>

              <ChipButton
                filled={!!date}
                onClick={() => setDateOpen(true)}
              >
                <CalendarIcon />
                <span>{date ? formatDate(date) : "Add Date"}</span>
              </ChipButton>
            </div>
          </div>

          <div className="try-details__right">
            <button
              type="button"
              className="try-polaroid"
              onClick={() => coverInputRef.current?.click()}
              aria-label={coverUri ? "Change cover image" : "Add a cover image"}
            >
              <div className="try-polaroid__window">
                {coverUri ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverUri} alt="Cover" />
                ) : (
                  <div className="try-polaroid__empty">
                    <ImagePlaceholderIcon />
                    <span className="try-polaroid__cta">Add a cover image</span>
                  </div>
                )}
              </div>
            </button>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleCoverPick}
            />
          </div>
        </div>

        <div className="try-details__footer">
          <p className="try-privacy">
            <LockIcon />
            <span>
              Everything you share with Epoch Lag stays private at all times.
            </span>
          </p>
          <button
            type="button"
            className="try-cta try-cta--preview"
            onClick={() => router.push("/try/preview")}
          >
            <EyeIcon /> Preview
          </button>
        </div>
      </section>

      {dateOpen && (
        <DateModal
          initial={date}
          onClose={() => setDateOpen(false)}
          onSubmit={(iso) => {
            dispatch(setDateAction(iso));
            setDateOpen(false);
          }}
        />
      )}

      {locationOpen && (
        <LocationModal
          initial={lagLocationToPicker(location)}
          onClose={() => setLocationOpen(false)}
          onSubmit={(v) => {
            dispatch(setLocationAction(pickerToLagLocation(v)));
            setLocationOpen(false);
          }}
        />
      )}
    </TryShell>
  );
}

// ---------- Sub-components ----------

function ChipButton({
  filled,
  onClick,
  children,
}: {
  filled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={`try-chip${filled ? " try-chip--filled" : ""}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

// ---------- Icons ----------

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2c2c2c" strokeWidth="1.6">
      <path d="M12 21s-7-7.3-7-12a7 7 0 0114 0c0 4.7-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </svg>
  );
}
function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2c2c2c" strokeWidth="1.6">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}
function ImagePlaceholderIcon() {
  return (
    <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#2c2c2c" strokeWidth="1.5">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2c2c2c" strokeWidth="1.6">
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 018 0v3" />
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

// ---------- Helpers ----------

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

function pickUploadedUrl(res: unknown): string | null {
  if (res && typeof res === "object") {
    const r = res as { secure_url?: string; url?: string };
    return r.secure_url || r.url || null;
  }
  return null;
}

// The authed composer's LocationModal returns a lean `LocationValue` shape;
// our slice stores the richer `LagLocation` with optional country/lat/lng
// fields. Converters bridge the two in both directions.
function pickerToLagLocation(v: LocationValue) {
  return {
    city: v.city || null,
    country: null,
    formattedAddress: v.formattedAddress || null,
    placeId: v.placeId || null,
    lat: null,
    lng: null,
  };
}

function lagLocationToPicker(
  v: { formattedAddress: string | null; placeId?: string | null; city: string | null } | null
): LocationValue | null {
  if (!v) return null;
  if (!v.formattedAddress && !v.city) return null;
  return {
    formattedAddress: v.formattedAddress || "",
    placeId: v.placeId || "",
    city: v.city || "",
  };
}
