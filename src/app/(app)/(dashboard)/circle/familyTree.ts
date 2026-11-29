// Family Tree row builder — generation-based bucketing driven by the BE
// graph (26 Nov 2026). Members are placed into rows by their `generation`
// field (2 grandparents, 1 parents, 0 self, -1 children, -2 grandchildren).
// Members with placed:false land in the "Also in your family" list below
// the tree until the user links them to the graph.
//
// Me is synthesized from graph.me and placed into row 0. When Me has an
// in-row spouse (same generation, mutual spouseIds), Me sits adjacent to
// that spouse; without one, Me centers the row.

import type {
  FamilyGraph,
  FamilyTreePerson,
} from "../../../../lib/circle/api";

export type TreeRows = {
  grandparents: FamilyTreePerson[];
  parents: FamilyTreePerson[];
  self: FamilyTreePerson[];
  children: FamilyTreePerson[];
  grandchildren: FamilyTreePerson[];
  // Everything that isn't placed into the graph yet.
  unmapped: FamilyTreePerson[];
};

const GEN_TO_BUCKET: Record<number, keyof Omit<TreeRows, "unmapped">> = {
  2: "grandparents",
  1: "parents",
  0: "self",
  "-1": "children" as unknown as "children",
  "-2": "grandchildren" as unknown as "grandchildren",
};

export function buildTreeRows(
  people: FamilyTreePerson[],
  me: FamilyTreePerson,
  graph: FamilyGraph | null,
): TreeRows {
  const rows: TreeRows = {
    grandparents: [],
    parents: [],
    self: [],
    children: [],
    grandchildren: [],
    unmapped: [],
  };

  const meId = graph?.meId ?? me._id;

  for (const p of people) {
    if (p._id === meId) continue; // Me is synthesized separately.
    // placed === false → "Also in your family"; others go into the bucket
    // matching their generation. Members from the pre-graph BE have no
    // generation value — they fall through to unmapped as well so the user
    // notices and can link them.
    if (p.placed === false) {
      rows.unmapped.push(p);
      continue;
    }
    const g = typeof p.generation === "number" ? p.generation : null;
    const bucket = g !== null ? GEN_TO_BUCKET[g] : undefined;
    if (!bucket) {
      rows.unmapped.push(p);
      continue;
    }
    rows[bucket].push(p);
  }

  // Place Me in row 0 — beside the first in-row spouse if any, otherwise
  // centered in the row.
  const selfSpouseIds = new Set(me.spouseIds ?? []);
  const spouseIndex = rows.self.findIndex(
    (p) => p._id && selfSpouseIds.has(p._id),
  );
  if (spouseIndex >= 0) {
    // Insert Me just before the spouse so the couple reads left→right.
    rows.self.splice(spouseIndex, 0, me);
  } else {
    const mid = Math.floor(rows.self.length / 2);
    rows.self.splice(mid, 0, me);
  }

  return rows;
}

// Four node states drive the avatar ring color. LINKED = member has an
// EpochLag account and we have the real profile picture. ACCOUNT_PENDING =
// member is on the app but hasn't accepted the family-tree invite yet.
// GHOST_INVITED = member isn't on the app but we sent an SMS/email invite.
// GHOST = member has no account and hasn't been invited.
export type PersonState = "LINKED" | "ACCOUNT_PENDING" | "GHOST_INVITED" | "GHOST";

export function getFamilyPersonState(p: FamilyTreePerson): PersonState {
  if (p.isMe || (p.isOnApp && p.isLinked)) return "LINKED";
  if (!p.isLinked && p.hasPendingInvite) return "ACCOUNT_PENDING";
  if (!p.isLinked && p.wasInvitedByMe) return "GHOST_INVITED";
  return "GHOST";
}

// Render order of priority:
//   1. User-typed slug ("Nani", "Bhaiya")
//   2. BE-computed relationshipLabel ("Mother", "Maternal Grandmother")
//   3. Legacy fallback: title-cased slug
export function relationshipLabel(p: FamilyTreePerson): string {
  const typed = (p.relationshipSlug || "").trim();
  if (typed) return typed.charAt(0).toUpperCase() + typed.slice(1);
  if (p.relationshipLabel) return p.relationshipLabel;
  return "";
}

// First index in the children row whose parentIds contain Me. Used by the
// Me → Children connector so nieces/nephews in the same row (which have
// different parents) don't get forked to from Me's trunk.
export function firstOwnChildIndex(
  children: FamilyTreePerson[],
  meId: string | null,
): number {
  if (!meId) return -1;
  return children.findIndex(
    (p) => Array.isArray(p.parentIds) && p.parentIds.includes(meId),
  );
}
