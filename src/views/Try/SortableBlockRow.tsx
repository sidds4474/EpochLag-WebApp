"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CSSProperties, ReactNode } from "react";

// Sortable wrapper used in the /try composer's block list. Exposes a drag
// handle on the left; the row content comes from children. Matches the
// handle look used by the authed in-app composer (2×2 grip dot grid).

export default function SortableBlockRow({
  id,
  disabled,
  children,
}: {
  id: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="try-block-row">
      <button
        type="button"
        className="try-block-row__handle"
        aria-label="Reorder block"
        {...listeners}
        {...attributes}
      >
        <DragHandleIcon />
      </button>
      <div className="try-block-row__body">{children}</div>
    </div>
  );
}

function DragHandleIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="7" cy="5" r="1.4" fill="currentColor" />
      <circle cx="13" cy="5" r="1.4" fill="currentColor" />
      <circle cx="7" cy="10" r="1.4" fill="currentColor" />
      <circle cx="13" cy="10" r="1.4" fill="currentColor" />
      <circle cx="7" cy="15" r="1.4" fill="currentColor" />
      <circle cx="13" cy="15" r="1.4" fill="currentColor" />
    </svg>
  );
}
