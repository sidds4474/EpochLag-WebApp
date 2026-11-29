"use client";

// Add/Edit a family tree member — right-side drawer on desktop, bottom
// sheet on mobile. Used by:
//   - the top-level "+ Add family member" button on the Family Tree tab
//   - the node action card's "Add a Relative" button — passes the node as
//     relativeTo so the new member is linked into the graph on create
//   - edit mode (pencil icon on the node card) — seeded from the person
//
// Layout follows the Nov 2026 mobile redesign:
//   • circular photo picker at top (tap to upload, immediate Cloudinary
//     upload on crop confirm, X to clear)
//   • 8 gendered relationship chips (Mom/Dad/Brother/Sister/Son/Daughter/
//     Husband/Wife) — each maps to one edgeType + gender tuple
//   • "What do you call them? (optional)" — writes to relationshipSlug
//   • Name + optional contact (phone, email)
//   • orange submit button ("Add to family tree" / "Save changes")

import { useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { ApiError } from "../../../../lib/api/client";
import {
  createFamilyPerson,
  fetchFamilyPhotoUploadParams,
  sendFamilyInvite,
  updateFamilyPerson,
  uploadFamilyPhoto,
  type FamilyEdgeType,
  type FamilyGender,
  type FamilyPersonPayload,
  type FamilyPersonPatch,
  type FamilyTreePerson,
} from "../../../../lib/circle/api";
import { searchFriends } from "../../../../lib/moments/api";
import type { FriendSearchResult } from "../../../../types/moment";
import Avatar from "../../../../components/Avatar";
import { CloseIcon } from "../icons";
import { CountryPicker } from "../../../../components/auth/CountryPicker";
import CoverCropModal from "./person/[userId]/CoverCropModal";

type PickedContact = {
  matchedUserId: string;
  firstName: string;
  lastName?: string;
  epochlagID?: string;
  profilePicture?: string | null;
};

type Chip = {
  key: string;
  label: string;
  edgeType: FamilyEdgeType;
  gender: FamilyGender;
};

// The chip order matches the mobile Figma. Each chip resolves atomically
// to an (edgeType, gender) pair — no secondary picker.
const CHIPS: Chip[] = [
  { key: "mom", label: "Mom", edgeType: "parent", gender: "female" },
  { key: "dad", label: "Dad", edgeType: "parent", gender: "male" },
  { key: "brother", label: "Brother", edgeType: "sibling", gender: "male" },
  { key: "sister", label: "Sister", edgeType: "sibling", gender: "female" },
  { key: "son", label: "Son", edgeType: "child", gender: "male" },
  { key: "daughter", label: "Daughter", edgeType: "child", gender: "female" },
  { key: "husband", label: "Husband", edgeType: "spouse", gender: "male" },
  { key: "wife", label: "Wife", edgeType: "spouse", gender: "female" },
];

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  // Edit mode seed. When present, the drawer renders in edit mode and skips
  // the chip picker (edges are edited from the node card, not from here).
  initial?: FamilyTreePerson | null;
  // The person the new member is being added relative to. Required for
  // graph-linked creates. Use `null` to explicitly fall through to the
  // legacy slug-only path (rare — reserved for recovery states).
  relativeTo?: { _id: string; name: string } | null;
  treeUserIds?: Set<string>;
};

type PhotoState =
  | { kind: "none" }
  | { kind: "existing"; url: string }
  | { kind: "uploading"; preview: string }
  | { kind: "uploaded"; publicId: string; preview: string };

export default function AddMemberForm({
  open,
  onClose,
  onSaved,
  initial = null,
  relativeTo = null,
  treeUserIds,
}: Props) {
  const isEdit = !!initial;

  const [chipKey, setChipKey] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [countryCode, setCountryCode] = useState("+1");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState<PickedContact | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [searchResults, setSearchResults] = useState<FriendSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [photo, setPhoto] = useState<PhotoState>({ kind: "none" });
  const [cropFile, setCropFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialSnapshot = useRef<{ hadPhone: boolean; hadEmail: boolean }>({
    hadPhone: false,
    hadEmail: false,
  });

  // Reseed every time the drawer opens. Edit mode pre-fills from `initial`;
  // create mode clears everything.
  useEffect(() => {
    if (!open) return;
    if (isEdit && initial) {
      setName(initial.name || "");
      setSlug(initial.relationshipSlug || "");
      setChipKey(null);
      setCountryCode(initial.countryCode || "+1");
      setPhone(initial.phone || "");
      setEmail(initial.email || "");
      setPicked(null);
      initialSnapshot.current = {
        hadPhone: !!initial.phone,
        hadEmail: !!initial.email,
      };
      // Edit-mode preview comes from photoUrl (what the user uploaded)
      // rather than profilePicture (which may be the account photo when
      // the member has an EpochLag account).
      setPhoto(
        initial.photoUrl
          ? { kind: "existing", url: initial.photoUrl }
          : { kind: "none" },
      );
    } else {
      setChipKey(null);
      setSlug("");
      setName("");
      setCountryCode("+1");
      setPhone("");
      setEmail("");
      setPicked(null);
      setPhoto({ kind: "none" });
      initialSnapshot.current = { hadPhone: false, hadEmail: false };
    }
    setSearchResults([]);
  }, [open, isEdit, initial]);

  // Scroll lock + Escape close while the drawer is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, submitting]);

  // Debounced friends search. Skipped in edit mode — changing the person's
  // identity mid-edit doesn't make sense.
  useEffect(() => {
    if (!open || isEdit || picked) {
      setSearchResults([]);
      return;
    }
    const q = name.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(() => {
      searchFriends(q, 1, 10)
        .then((list) => {
          if (cancelled) return;
          const existing = treeUserIds ?? new Set<string>();
          setSearchResults(list.filter((u) => !existing.has(u._id)));
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [name, open, isEdit, picked, treeUserIds]);

  function pickFriend(f: FriendSearchResult) {
    setPicked({
      matchedUserId: f._id,
      firstName: f.firstName,
      lastName: f.lastName,
      epochlagID: f.epochlagID,
      profilePicture: f.profilePicture,
    });
    const display = [f.firstName, f.lastName].filter(Boolean).join(" ").trim();
    setName(display || f.firstName);
    setSearchResults([]);
  }

  function clearPhoto() {
    setPhoto({ kind: "none" });
  }

  function onPhotoFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (!f) return;
    setCropFile(f);
  }

  // Uploads the cropped avatar to Cloudinary immediately — mobile parity.
  // Defer-until-submit would race the submit button for the publicId.
  async function handleCropConfirm(blob: Blob, filename: string) {
    setCropFile(null);
    const preview = URL.createObjectURL(blob);
    setPhoto({ kind: "uploading", preview });
    try {
      const file = new File([blob], filename, { type: blob.type || "image/jpeg" });
      const params = await fetchFamilyPhotoUploadParams({
        fileName: file.name,
        mimeType: file.type || "image/jpeg",
        fileSize: file.size,
      });
      const publicId = await uploadFamilyPhoto(file, params);
      setPhoto({ kind: "uploaded", publicId, preview });
    } catch {
      toast.error("Couldn't upload photo. Try again.");
      setPhoto({ kind: "none" });
      URL.revokeObjectURL(preview);
    }
  }

  const canSubmit = (() => {
    if (submitting) return false;
    if (photo.kind === "uploading") return false;
    if (name.trim().length === 0) return false;
    if (phone.trim().length > 0 && countryCode.trim().length === 0) return false;
    return true;
  })();

  async function handleSubmit() {
    if (!canSubmit) return;

    const chip = CHIPS.find((c) => c.key === chipKey);
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    const trimmedSlug = slug.trim();

    setSubmitting(true);
    try {
      if (isEdit && initial) {
        // Build a partial patch of only what changed. Photos: send
        // photoPublicId when uploaded, `null` to clear, omit otherwise.
        const patch: FamilyPersonPatch = {};
        if (name.trim() !== initial.name) patch.name = name.trim();
        if (trimmedSlug !== (initial.relationshipSlug ?? "")) {
          patch.relationshipSlug = trimmedSlug || undefined;
        }
        const phoneField =
          initialSnapshot.current.hadPhone && trimmedPhone.length === 0
            ? null
            : trimmedPhone || undefined;
        if (phoneField !== undefined && phoneField !== (initial.phone ?? null)) {
          patch.phone = phoneField;
          if (phoneField) patch.countryCode = countryCode.trim();
        }
        const emailField =
          initialSnapshot.current.hadEmail && trimmedEmail.length === 0
            ? null
            : trimmedEmail || undefined;
        if (emailField !== undefined && emailField !== (initial.email ?? null)) {
          patch.email = emailField;
        }
        if (photo.kind === "uploaded") patch.photoPublicId = photo.publicId;
        else if (photo.kind === "none" && initial.photoUrl)
          patch.photoPublicId = null;

        if (Object.keys(patch).length === 0) {
          onSaved();
          onClose();
          return;
        }
        await updateFamilyPerson(initial._id, patch);
        toast.success("Changes saved");
        onSaved();
        onClose();
        return;
      }

      // Create. Ship relativeTo + edgeType together (mandatory pairing per
      // BE) OR neither (legacy slug-only create). Gender travels alone.
      const payload: FamilyPersonPayload = {
        name: name.trim(),
        relationshipSlug: trimmedSlug || undefined,
        photoPublicId:
          photo.kind === "uploaded" ? photo.publicId : undefined,
      };
      if (relativeTo && chip) {
        payload.relativeTo = relativeTo._id;
        payload.edgeType = chip.edgeType;
        payload.gender = chip.gender;
      } else if (chip) {
        // No relativeTo was provided — send gender but omit the paired
        // edge fields. BE will drop the member into "Also in your family"
        // until the user links them.
        payload.gender = chip.gender;
      }
      if (picked?.matchedUserId) payload.linkedUserId = picked.matchedUserId;
      else {
        if (trimmedPhone) {
          payload.phone = trimmedPhone;
          payload.countryCode = countryCode.trim();
        }
        if (trimmedEmail) payload.email = trimmedEmail;
      }

      const res = await createFamilyPerson(payload);
      toast.success("Added to family tree");
      const newId = res.person._id;
      onSaved();
      onClose();

      // Optional auto-invite follow-up — only when caller gave us a way to
      // reach the new member. Non-fatal on failure.
      const invitePayload: Record<string, string> = {};
      if (picked?.matchedUserId) {
        invitePayload.userId = picked.matchedUserId;
      } else {
        if (trimmedPhone) {
          invitePayload.phone = trimmedPhone;
          invitePayload.countryCode = countryCode.trim();
        }
        if (trimmedEmail) invitePayload.email = trimmedEmail;
      }
      if (Object.keys(invitePayload).length > 0 && newId) {
        try {
          const inv = await sendFamilyInvite(newId, invitePayload);
          if (inv.invitedExistingUser) toast.success("Invitation sent");
          else if (inv.inviteToken) await shareInviteToken(inv.inviteToken);
        } catch {
          /* non-fatal */
        }
      }
    } catch (err) {
      handleFamilyError(err);
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  const headerText = isEdit
    ? "Edit family member"
    : relativeTo
      ? `Add a Relative to ${relativeTo.name}`
      : "Add family member";
  const pickerHeader =
    !isEdit && relativeTo
      ? relativeTo._id && isMe(relativeTo)
        ? "Who are they to you?"
        : `${relativeTo.name}'s…`
      : null;

  const submitLabel = isEdit ? "Save changes" : "Add to family tree";
  const contactHidden = !!picked && !isEdit;

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/40 flex justify-end"
      onClick={() => !submitting && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full lg:max-w-[420px] h-full bg-white lg:shadow-[-10px_0_40px_rgba(0,0,0,0.15)] flex flex-col overflow-hidden animate-[slide-in-right_200ms_ease-out]"
      >
        <header className="flex items-start justify-between px-[24px] pt-[24px] pb-[12px]">
          <h2 className="font-ivy text-[#2C2C2C] text-[20px] md:text-[22px] leading-tight pr-[8px]">
            {headerText}
          </h2>
          <button
            type="button"
            onClick={() => !submitting && onClose()}
            aria-label="Close"
            className="w-[32px] h-[32px] rounded-full bg-[#ededed] text-primary-blue flex items-center justify-center hover:bg-[#e3e3e3] transition-colors shrink-0"
          >
            <CloseIcon width={14} height={14} />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-[24px] pb-[16px] pt-[4px]">
          {/* Photo picker */}
          <PhotoPicker
            photo={photo}
            onPick={() => fileInputRef.current?.click()}
            onClear={clearPhoto}
            pickedProfilePicture={picked?.profilePicture ?? null}
            firstName={picked?.firstName ?? name}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPhotoFilePicked}
          />

          {!isEdit && (
            <>
              {pickerHeader && (
                <p className="mt-[20px] font-montserrat text-[#2C2C2C] text-[13px]">
                  {pickerHeader}
                </p>
              )}
              <div className="mt-[8px] -mx-[4px] overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-[8px] px-[4px] pb-[4px]">
                  {CHIPS.map((c) => {
                    const selected = chipKey === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() =>
                          setChipKey(selected ? null : c.key)
                        }
                        className={`shrink-0 px-[16px] py-[8px] rounded-full font-montserrat text-[13px] transition-colors ${
                          selected
                            ? "bg-[#2C2C2C] text-white"
                            : "bg-[#EDEDED] text-[#2C2C2C] hover:bg-[#E3E3E3]"
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="What do you call them? (optional)"
                className="mt-[14px] w-full bg-white border border-black/10 rounded-full px-[16px] py-[12px] font-montserrat text-[14px] text-[#2C2C2C] placeholder:text-[#848484] focus:outline-none focus:ring-2 focus:ring-primary-blue/30"
              />
            </>
          )}

          {/* Name + friend-search dropdown */}
          <div className="mt-[14px] relative">
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (picked) setPicked(null);
              }}
              placeholder="Name"
              className="w-full bg-white border border-black/10 rounded-full px-[16px] pr-[36px] py-[12px] font-montserrat text-[14px] text-[#2C2C2C] placeholder:text-[#848484] focus:outline-none focus:ring-2 focus:ring-primary-blue/30"
            />
            {picked && (
              <button
                type="button"
                onClick={() => setPicked(null)}
                aria-label="Unlink picked person"
                className="absolute right-[10px] top-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full bg-[#EDEDED] text-[#848484] flex items-center justify-center hover:bg-[#E3E3E3]"
              >
                <CloseIcon width={10} height={10} />
              </button>
            )}

            {!picked && searchResults.length > 0 && (
              <ul className="absolute left-0 right-0 top-full mt-[6px] z-10 bg-white rounded-[14px] shadow-[0_6px_20px_rgba(0,0,0,0.12)] max-h-[220px] overflow-y-auto">
                {searchResults.map((f) => (
                  <li key={f._id}>
                    <button
                      type="button"
                      onClick={() => pickFriend(f)}
                      className="w-full flex items-center gap-[10px] px-[12px] py-[10px] text-left hover:bg-black/[0.03]"
                    >
                      <Avatar
                        user={{
                          firstName: f.firstName,
                          profilePicture: f.profilePicture ?? null,
                        }}
                        size={36}
                      />
                      <div className="flex-1 min-w-0 leading-tight">
                        <p className="font-ivy text-[#2C2C2C] text-[14px] truncate">
                          {[f.firstName, f.lastName]
                            .filter(Boolean)
                            .join(" ")
                            .trim() || f.firstName}
                        </p>
                        {f.epochlagID && (
                          <p className="font-montserrat text-[#848484] text-[11px] truncate">
                            {f.epochlagID}
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!picked &&
              searching &&
              searchResults.length === 0 &&
              name.trim().length >= 2 && (
                <p className="absolute left-[16px] top-full mt-[6px] font-montserrat text-[#848484] text-[11px]">
                  Searching…
                </p>
              )}
          </div>

          {!contactHidden && (
            <>
              <p className="mt-[20px] font-montserrat text-[#2C2C2C] text-[13px]">
                Contact (Optional)
              </p>
              <div className="mt-[8px] flex items-center gap-[8px]">
                <div className="shrink-0 border border-black/10 rounded-full px-[4px] py-[2px] flex items-center">
                  <CountryPicker
                    value={countryCode}
                    onChange={(dial) => setCountryCode(dial)}
                  />
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="flex-1 bg-white border border-black/10 rounded-full px-[16px] py-[12px] font-montserrat text-[14px] text-[#2C2C2C] placeholder:text-[#848484] focus:outline-none focus:ring-2 focus:ring-primary-blue/30"
                />
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="mt-[10px] w-full bg-white border border-black/10 rounded-full px-[16px] py-[12px] font-montserrat text-[14px] text-[#2C2C2C] placeholder:text-[#848484] focus:outline-none focus:ring-2 focus:ring-primary-blue/30"
              />
            </>
          )}
        </div>

        <div className="border-t border-black/5 px-[24px] py-[16px]">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="w-full bg-primary-orange text-white rounded-full py-[12px] font-montserrat font-semibold text-[14px] hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {submitting ? "Saving…" : submitLabel}
          </button>
        </div>
      </div>

      {cropFile && (
        <CoverCropModal
          file={cropFile}
          shape="circle"
          onCancel={() => setCropFile(null)}
          onConfirm={handleCropConfirm}
        />
      )}
    </div>
  );
}

function PhotoPicker({
  photo,
  onPick,
  onClear,
  pickedProfilePicture,
  firstName,
}: {
  photo: PhotoState;
  onPick: () => void;
  onClear: () => void;
  pickedProfilePicture: string | null;
  firstName: string;
}) {
  const src =
    photo.kind === "uploaded" || photo.kind === "uploading"
      ? photo.preview
      : photo.kind === "existing"
        ? photo.url
        : pickedProfilePicture;

  return (
    <div className="flex items-center justify-center my-[12px]">
      <div className="relative">
        <button
          type="button"
          onClick={onPick}
          aria-label="Upload photo"
          className="w-[88px] h-[88px] rounded-full bg-[#EDEDED] flex items-center justify-center overflow-hidden hover:bg-[#E3E3E3] transition-colors"
        >
          {src ? (
            <Avatar
              user={{ firstName, profilePicture: src }}
              size={88}
              className="!w-full !h-full"
            />
          ) : (
            <CameraGlyph />
          )}
          {photo.kind === "uploading" && (
            <span className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center">
              <span className="w-[22px] h-[22px] border-[2.5px] border-white/40 border-t-white rounded-full animate-spin" />
            </span>
          )}
        </button>
        {(photo.kind === "existing" || photo.kind === "uploaded") && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Remove photo"
            className="absolute -top-[2px] -right-[2px] w-[24px] h-[24px] rounded-full bg-white border border-black/10 text-[#2C2C2C] flex items-center justify-center shadow-sm hover:bg-[#F3F3F3]"
          >
            <CloseIcon width={10} height={10} />
          </button>
        )}
      </div>
    </div>
  );
}

function CameraGlyph() {
  return (
    <svg width={28} height={28} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 8a2 2 0 0 1 2-2h2l1.2-1.6a1 1 0 0 1 .8-.4h4a1 1 0 0 1 .8.4L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z"
        stroke="#848484"
        strokeWidth={1.6}
      />
      <circle cx={12} cy={13} r={3.3} stroke="#848484" strokeWidth={1.6} />
    </svg>
  );
}

function isMe(relativeTo: { _id: string; name: string }): boolean {
  // The parent passes name: "You" when adding relative to Me.
  return relativeTo.name === "You" || relativeTo.name === "Me";
}

// ---------- Error mapping (shared with the node card) ----------

export function handleFamilyError(err: unknown): void {
  if (!(err instanceof ApiError)) {
    toast.error("Something went wrong. Please try again.");
    return;
  }
  const code = err.code || "";
  const map: Record<string, string> = {
    PARENTS_FULL: "This person already has two parents linked.",
    ALREADY_HAS_PARENTS:
      "Adding this link would give them more than two parents.",
    INVALID_LINK: "That link isn't allowed.",
    PERSON_NOT_FOUND: "That person isn't in your tree anymore.",
    SELF_ROW: "You can't do that to yourself.",
    NOT_PERSON_OWNER: "That person isn't in your tree anymore.",
    DUPLICATE_PERSON: "That person is already in your tree.",
    CANNOT_INVITE_SELF: "You can't invite yourself.",
    USER_ALREADY_IN_TREE:
      err.message || "Someone in your tree is already linked to that account.",
    COVER_NOT_OWNED:
      "Something went wrong with your photo. Please upload it again.",
    COVER_NOT_FOUND:
      "Something went wrong with your photo. Please upload it again.",
    COVER_INVALID:
      "That photo couldn't be used. Try a different image.",
    COVER_VERIFY_FAILED:
      "We couldn't verify your photo upload. Please try again.",
  };
  const copy = map[code] || err.message || "Something went wrong. Please try again.";
  toast.error(copy);
}

async function shareInviteToken(token: string) {
  // Token is a SECRET — never log, never send to analytics.
  const url = `https://epochlag.com/family-invite/${token}`;
  const text = `Join me on Epoch Lag so I can add you to my Family Tree. ${url}`;
  const navAny = typeof navigator !== "undefined" ? navigator : null;
  if (navAny && typeof navAny.share === "function") {
    try {
      await navAny.share({ text });
      return;
    } catch {
      /* fall through to clipboard */
    }
  }
  if (navAny?.clipboard?.writeText) {
    try {
      await navAny.clipboard.writeText(url);
      toast.success("Invite link copied");
      return;
    } catch {
      /* no-op */
    }
  }
  toast.success("Invite created");
}
