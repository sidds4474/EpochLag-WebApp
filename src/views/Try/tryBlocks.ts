// Block model + helpers for the /try composer. Mirrors the authed in-app
// StoryComposer's EditorBlock (see new-story/StoryComposer.tsx) so the
// pseudo-XML serializer in src/lib/create/content.ts can be reused as-is
// — the output is the string the anon merge pipeline hands to BE as
// `content`, which ThreadViewer then parses back via parseStoryContent.ts.

import type { StoryBlock } from "../../lib/create/content";
import type { TryBlock } from "../../lib/onboarding/store/slices/createALagSlice";

export type { TryBlock };

let blockIdCounter = 0;
export function makeBlockId(prefix: string): string {
  blockIdCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${blockIdCounter}`;
}

export function emptyTextBlock(): TryBlock {
  return { id: makeBlockId("text"), type: "text", text: "" };
}

export function isEmptyText(b: TryBlock | undefined): boolean {
  return !!b && b.type === "text" && b.text.trim().length === 0;
}

// True for a text block that was auto-inserted from the live STT stream
// when a recording stopped. Rendered with a "TRANSCRIPT" label in the
// composer and preview. Mirrors the authed composer's convention.
export function isTranscriptBlock(b: TryBlock): boolean {
  return b.type === "text" && b.id.startsWith("text-stt-");
}

// Convert the /try composer's local state into the StoryBlock shape that
// serializeBlocksToContent() expects. Media blocks without an uploadedUrl
// yet are dropped — the caller is expected to wait for uploads to settle
// before serializing (TryPreview enforces this).
export function tryBlocksToStoryBlocks(blocks: TryBlock[]): StoryBlock[] {
  const out: StoryBlock[] = [];
  for (const b of blocks) {
    if (b.type === "text") {
      if (b.text.trim()) out.push({ type: "text", text: b.text });
      continue;
    }
    const url = b.uploadedUrl;
    if (url) out.push({ type: b.type, url });
  }
  return out;
}
