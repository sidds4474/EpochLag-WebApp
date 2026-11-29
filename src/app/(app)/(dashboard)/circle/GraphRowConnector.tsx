// Per-edge connector between two generation rows. For each child in the
// lower row whose parentIds reference someone in the upper row, we draw one
// SVG path:
//   trunk down from the midpoint of (explicit parents + their spouses)
//   → horizontal bus at the halfway Y
//   → vertical drop to the child's center
//
// Trunk anchors on (explicit parents ∪ each parent's in-row spouses) so a
// child whose BE payload only lists `[mother._id]` still visually connects
// to mother AND her spouse (step-father) — matches the mobile logic in
// `GraphRowConnector`.

import type { FamilyTreePerson } from "../../../../lib/circle/api";
import {
  CONNECTOR_HEIGHT,
  CORNER_R,
  NODE_GAP,
  NODE_SLOT_W,
} from "./treeConstants";

const STROKE = "#232323";
const STROKE_OPACITY = 0.35;
const STROKE_WIDTH = 1.5;

type Props = {
  parents: FamilyTreePerson[];
  children: FamilyTreePerson[];
  height?: number;
};

const rowWidth = (n: number) =>
  n > 0 ? n * NODE_SLOT_W + (n - 1) * NODE_GAP : 0;
const slotCenterX = (i: number) =>
  i * (NODE_SLOT_W + NODE_GAP) + NODE_SLOT_W / 2;

export default function GraphRowConnector({
  parents,
  children,
  height = CONNECTOR_HEIGHT,
}: Props) {
  if (parents.length === 0 || children.length === 0) return null;

  const parentRowW = rowWidth(parents.length);
  const childRowW = rowWidth(children.length);
  const svgWidth = Math.max(parentRowW, childRowW);
  const parentOffset = (svgWidth - parentRowW) / 2;
  const childOffset = (svgWidth - childRowW) / 2;

  const busY = height / 2;
  const trunkTopY = 0;
  const dropBottomY = height;
  const R = CORNER_R;

  // Build id → row index maps so each child can find its parents' x centers.
  const parentIndex = new Map<string, number>();
  parents.forEach((p, i) => {
    if (p._id) parentIndex.set(p._id, i);
  });

  const paths: string[] = [];

  children.forEach((child, childI) => {
    const parentIds = child.parentIds ?? [];
    if (parentIds.length === 0) return;

    // Explicit parents that actually sit in the row above.
    const explicitParents = parentIds
      .map((id) => parentIndex.get(id))
      .filter((i): i is number => typeof i === "number");
    if (explicitParents.length === 0) return;

    // Expand with each explicit parent's in-row spouses so the trunk anchors
    // between a couple rather than dropping off one head.
    const extended = new Set<number>(explicitParents);
    for (const idx of explicitParents) {
      const parent = parents[idx];
      const spouseIds = parent.spouseIds ?? [];
      for (const spouseId of spouseIds) {
        const spouseIdx = parentIndex.get(spouseId);
        if (typeof spouseIdx === "number") extended.add(spouseIdx);
      }
    }

    const anchorIdxs = Array.from(extended);
    const anchorCenters = anchorIdxs.map(
      (i) => parentOffset + slotCenterX(i),
    );
    const trunkX =
      anchorCenters.reduce((a, b) => a + b, 0) / anchorCenters.length;

    const cx = childOffset + slotCenterX(childI);

    if (Math.abs(cx - trunkX) < 0.5) {
      // Straight drop — trunk sits directly over child.
      paths.push(`M ${trunkX} ${trunkTopY} L ${cx} ${dropBottomY}`);
      return;
    }

    const dir = (cx > trunkX ? 1 : -1) as 1 | -1;
    paths.push(
      `M ${trunkX} ${trunkTopY} L ${trunkX} ${busY - R} ` +
        `Q ${trunkX} ${busY} ${trunkX + dir * R} ${busY} ` +
        `L ${cx - dir * R} ${busY} ` +
        `Q ${cx} ${busY} ${cx} ${busY + R} ` +
        `L ${cx} ${dropBottomY}`,
    );
  });

  if (paths.length === 0) return null;

  return (
    <div
      style={{
        width: svgWidth,
        height,
        alignSelf: "center",
        pointerEvents: "none",
      }}
    >
      <svg width={svgWidth} height={height}>
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            stroke={STROKE}
            strokeOpacity={STROKE_OPACITY}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
      </svg>
    </div>
  );
}

// Horizontal pair line between every mutual-spouse pair in a single row.
// Rendered as an absolutely-positioned overlay inside the row container so
// the lines sit at avatar-center height.
export function SpouseRowLines({
  row,
  avatarCenterY,
}: {
  row: FamilyTreePerson[];
  avatarCenterY: number;
}) {
  if (row.length < 2) return null;
  const rowW = rowWidth(row.length);
  const idx = new Map<string, number>();
  row.forEach((p, i) => {
    if (p._id) idx.set(p._id, i);
  });

  // Only draw when BOTH people reference each other — avoids a one-sided
  // "I think they're my spouse" artifact during a mid-edit state.
  const pairs = new Set<string>();
  const lines: Array<{ from: number; to: number }> = [];
  row.forEach((p, i) => {
    for (const spouseId of p.spouseIds ?? []) {
      const j = idx.get(spouseId);
      if (typeof j !== "number" || j === i) continue;
      const other = row[j];
      if (!other.spouseIds?.includes(p._id)) continue;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (pairs.has(key)) continue;
      pairs.add(key);
      lines.push({ from: Math.min(i, j), to: Math.max(i, j) });
    }
  });

  if (lines.length === 0) return null;

  return (
    <svg
      width={rowW}
      height={avatarCenterY * 2}
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      }}
    >
      {lines.map((ln, i) => {
        const x1 = slotCenterX(ln.from);
        const x2 = slotCenterX(ln.to);
        return (
          <line
            key={i}
            x1={x1}
            y1={avatarCenterY}
            x2={x2}
            y2={avatarCenterY}
            stroke={STROKE}
            strokeOpacity={STROKE_OPACITY}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}
