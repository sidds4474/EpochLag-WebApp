"use client";

// Node action card — centered white card modal shown when the user taps an
// existing family-tree node (except Me, which opens Add directly). Matches
// the Nov 2026 mobile Figma: close X top-right, avatar + name +
// relationship, "View Relationship" outlined (LINKED only), "Add a
// Relative" orange filled, "Remove from Tree" red text link. No inline
// 3-dot menu, no Invite row, no pencil — edit lands on a follow-up pass.

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "react-hot-toast";
import Avatar from "../../../../components/Avatar";
import ConfirmationModal from "../../../../components/ConfirmationModal/ConfirmationModal";
import {
  deleteFamilyPerson,
  prewarmCirclePerson,
  type FamilyTreePerson,
} from "../../../../lib/circle/api";
import { CloseIcon } from "../icons";
import { getFamilyPersonState, relationshipLabel } from "./familyTree";
import { handleFamilyError } from "./AddMemberForm";

type Props = {
  open: boolean;
  person: FamilyTreePerson | null;
  onClose: () => void;
  onRemoved: (personId: string) => void;
  onEdit: (person: FamilyTreePerson) => void; // reserved — currently unused by the Figma
  onAddRelative: (person: FamilyTreePerson) => void;
};

export default function NodeActionCard({
  open,
  person,
  onClose,
  onRemoved,
  onAddRelative,
}: Props) {
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);

  // Scroll lock + Escape close while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !removing) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, removing]);

  // Prewarm the relationship detail so tapping View Relationship feels
  // instant — the person page then reads from the module cache.
  useEffect(() => {
    if (!open || !person) return;
    const linked =
      person.userId || person.accountUserId || person.linkedUserId || null;
    if (linked && getFamilyPersonState(person) === "LINKED") {
      prewarmCirclePerson(linked);
    }
  }, [open, person]);

  if (!open || !person) return null;

  const state = getFamilyPersonState(person);
  const linkedUserId =
    person.userId || person.accountUserId || person.linkedUserId || null;
  const canViewRelationship = state === "LINKED" && !!linkedUserId;
  const label = relationshipLabel(person) || "Relative";

  async function handleRemove() {
    if (removing || !person) return;
    setRemoving(true);
    try {
      await deleteFamilyPerson(person._id);
      toast.success("Removed from your tree");
      onRemoved(person._id);
      onClose();
    } catch (err) {
      handleFamilyError(err);
      setRemoving(false);
      setConfirmRemoveOpen(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/40 flex items-center justify-center px-[20px]"
      onClick={() => !removing && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[320px] bg-white rounded-[20px] px-[24px] pt-[20px] pb-[22px] relative"
      >
        <button
          type="button"
          onClick={() => !removing && onClose()}
          aria-label="Close"
          className="absolute top-[14px] right-[14px] w-[28px] h-[28px] rounded-full bg-[#ededed] text-[#2C2C2C] flex items-center justify-center hover:bg-[#e3e3e3] transition-colors"
        >
          <CloseIcon width={12} height={12} />
        </button>

        <div className="flex flex-col items-center">
          <div className="w-[88px] h-[88px] rounded-full overflow-hidden ring-[2px] ring-[#A5A5A5] mt-[6px]">
            <Avatar
              user={{
                firstName: person.name,
                profilePicture: person.profilePicture ?? null,
              }}
              size={88}
              className="!w-full !h-full"
            />
          </div>

          <p className="mt-[10px] font-ivy text-[#2C2C2C] text-[20px] text-center">
            {person.name}
          </p>
          <p className="font-montserrat text-[#848484] text-[13px] text-center">
            {label}
          </p>

          {canViewRelationship && linkedUserId && (
            <Link
              href={`/circle/person/${linkedUserId}`}
              onClick={onClose}
              prefetch
              className="mt-[18px] w-full px-[20px] py-[10px] rounded-full border border-[#2C2C2C]/30 font-montserrat text-[13px] text-[#2C2C2C] text-center hover:bg-black/[0.03] transition-colors"
            >
              View Relationship
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onAddRelative(person);
            }}
            className="mt-[12px] w-full bg-primary-orange text-white rounded-full py-[11px] font-montserrat font-semibold text-[14px] hover:opacity-90 transition-opacity"
          >
            Add a Relative
          </button>

          <button
            type="button"
            onClick={() => setConfirmRemoveOpen(true)}
            className="mt-[14px] font-montserrat text-[#D95F3B] text-[13px] hover:underline"
          >
            Remove from Tree
          </button>
        </div>
      </div>

      <ConfirmationModal
        open={confirmRemoveOpen}
        title="Remove from tree?"
        body={`${person.name} will be removed from your Family Tree. Stories they're on will still exist.`}
        confirmLabel="Remove"
        destructive
        onConfirm={handleRemove}
        onCancel={() => {
          if (!removing) setConfirmRemoveOpen(false);
        }}
      />
    </div>
  );
}
