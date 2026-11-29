"use client";

// Centered modal that patches the viewer's own gender on graph.meId. Three
// chips: Female / Male / Prefer not to say. On success → onSaved() so the
// parent can refetch the tree and the "What's your gender?" banner can
// disappear. BE recomputes everyone's labels based on gender context, so
// refetch is important (Father vs Parent, Wife vs Spouse).

import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  updateFamilyPerson,
  type FamilyGender,
} from "../../../../lib/circle/api";
import { handleFamilyError } from "./AddMemberForm";
import { CloseIcon } from "../icons";

type Props = {
  open: boolean;
  meId: string | null;
  onClose: () => void;
  onSaved: () => void;
};

const OPTIONS: Array<{ key: FamilyGender; label: string }> = [
  { key: "female", label: "Female" },
  { key: "male", label: "Male" },
  { key: "non_binary", label: "Prefer not to say" },
];

export default function GenderSheet({ open, meId, onClose, onSaved }: Props) {
  const [choice, setChoice] = useState<FamilyGender | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setChoice(null);
      setSaving(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, saving]);

  async function handleSave() {
    if (!choice || !meId || saving) return;
    setSaving(true);
    try {
      await updateFamilyPerson(meId, { gender: choice });
      toast.success("Saved");
      onSaved();
      onClose();
    } catch (err) {
      handleFamilyError(err);
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/40 flex items-center justify-center px-[20px]"
      onClick={() => !saving && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] bg-white rounded-[20px] px-[24px] pt-[20px] pb-[22px] relative"
      >
        <button
          type="button"
          onClick={() => !saving && onClose()}
          aria-label="Close"
          className="absolute top-[14px] right-[14px] w-[28px] h-[28px] rounded-full bg-[#ededed] text-[#2C2C2C] flex items-center justify-center hover:bg-[#e3e3e3]"
        >
          <CloseIcon width={12} height={12} />
        </button>

        <h2 className="font-ivy text-[#2C2C2C] text-[20px] text-center">
          What's your gender?
        </h2>
        <p className="mt-[6px] font-montserrat text-[#848484] text-[13px] text-center">
          Helps us label your family (Mother vs Parent, Wife vs Spouse).
        </p>

        <div className="mt-[18px] flex flex-wrap items-center justify-center gap-[8px]">
          {OPTIONS.map((opt) => {
            const selected = choice === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setChoice(opt.key)}
                className={`px-[16px] py-[10px] rounded-full font-montserrat text-[13px] transition-colors ${
                  selected
                    ? "bg-[#2C2C2C] text-white"
                    : "bg-[#EDEDED] text-[#2C2C2C] hover:bg-[#E3E3E3]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={!choice || saving}
          className="mt-[20px] w-full bg-primary-orange text-white rounded-full py-[12px] font-montserrat font-semibold text-[14px] hover:opacity-90 transition-opacity disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
