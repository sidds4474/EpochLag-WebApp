import { api } from "../api/client";

type Envelope<T> = { success: boolean; message?: string; data: T };

export type TimelinePerson = {
  _id?: string;
  firstName?: string | null;
  lastName?: string | null;
  profilePicture?: string | null;
};

export type TimelineEntry = {
  threadId: string;
  promptCard?: {
    _id?: string;
    content?: string | null;
    title?: string | null;
    imageUrl?: string | null;
    author?: TimelinePerson | null;
  } | null;
  latestStory?: {
    _id?: string;
    title?: string | null;
    content?: string | null;
    dateOfStory?: string | null;
    createdAt?: string | null;
    coverImage?: string | null;
  } | null;
  people?: TimelinePerson[];
  coverImage?: string | null;
  isBookmarked?: boolean;
  content?: string | null;
  // Client-tagged during the fetch merge. Hidden rows come from
  // GET /timeline/hidden and get `true`; everything from the visible
  // GET /timeline is `false`. The pending-toggle override may flip it
  // for up to 5s after a user hide/unhide while BE catches up.
  isHidden?: boolean;
};

// Raw shape returned by GET /timeline/hidden/:userId — mobile normalizes
// `story` → `latestStory` before merging into the year buckets.
type HiddenRow = Omit<TimelineEntry, "isHidden" | "latestStory"> & {
  story?: TimelineEntry["latestStory"];
  latestStory?: TimelineEntry["latestStory"];
};
type HiddenResponse = { stories?: HiddenRow[] };

export type TimelineYearBucket = {
  year: number;
  stories: TimelineEntry[];
};

export type TimelineResponse = {
  timelineData: TimelineYearBucket[];
};

export function yearOf(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.getUTCFullYear();
}

// Timeline load — fetches the visible list AND (on a user's own timeline)
// the per-user hidden list in parallel, dedupes the visible rows by
// threadId, normalizes the hidden shape (`story` → `latestStory`), tags
// every row with `isHidden`, and merges hidden rows into the correct
// year bucket. Hidden fetch is best-effort: a 4xx/5xx yields the visible-
// only list instead of blocking the whole load.
//
// Group timelines skip the hidden fetch — BE doesn't track per-group
// hidden state (mobile does the same `!groupId && userId` gate).
export async function fetchTimeline(params?: {
  userId?: string;
  groupId?: string;
}): Promise<TimelineYearBucket[]> {
  const visibleUrl = params?.groupId
    ? `/api/stories/timeline?groupId=${encodeURIComponent(params.groupId)}`
    : params?.userId
      ? `/api/stories/timeline/${encodeURIComponent(params.userId)}`
      : `/api/stories/timeline`;

  const canFetchHidden = !!params?.userId && !params?.groupId;

  const [visibleRes, hiddenRes] = await Promise.all([
    api.get<Envelope<TimelineResponse>>(visibleUrl),
    canFetchHidden
      ? api
          .get<Envelope<HiddenResponse>>(
            `/api/stories/timeline/hidden/${encodeURIComponent(params!.userId!)}`,
          )
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const visibleRaw = visibleRes.data?.timelineData ?? [];
  const dedupedVisible = dedupeTimelineByThread(visibleRaw);
  // Tag visible rows with isHidden: false — we'll overlay the hidden
  // rows (and any pending-toggle overrides) on top of this.
  let merged: TimelineYearBucket[] = dedupedVisible.map((y) => ({
    ...y,
    stories: y.stories.map((s) => ({ ...s, isHidden: false })),
  }));

  for (const row of hiddenRes?.data?.stories ?? []) {
    // Hidden endpoint returns the story under `story`; visible under
    // `latestStory`. Normalize so downstream code sees one shape.
    const latestStory = row.latestStory ?? row.story;
    if (!latestStory) continue;
    const year =
      yearOf(latestStory.dateOfStory) ?? yearOf(latestStory.createdAt);
    if (year == null) continue;
    const entry: TimelineEntry = {
      ...row,
      latestStory,
      isHidden: true,
    };
    merged = insertIntoYear(merged, year, entry);
  }

  return merged;
}

function insertIntoYear(
  buckets: TimelineYearBucket[],
  year: number,
  entry: TimelineEntry,
): TimelineYearBucket[] {
  const idx = buckets.findIndex((b) => b.year === year);
  if (idx === -1) {
    const next = [...buckets, { year, stories: [entry] }];
    next.sort((a, b) => b.year - a.year);
    return next;
  }
  const bucket = buckets[idx];
  const stories = [...bucket.stories, entry];
  stories.sort((a, b) => {
    const da = a?.latestStory?.dateOfStory || a?.latestStory?.createdAt || "";
    const db = b?.latestStory?.dateOfStory || b?.latestStory?.createdAt || "";
    return db.localeCompare(da);
  });
  const next = [...buckets];
  next[idx] = { ...bucket, stories };
  return next;
}

export async function hideTimelineStory(
  storyId: string,
  targetUserId: string,
): Promise<void> {
  await api.post<Envelope<unknown>>(`/api/stories/timeline/hide`, {
    storyId,
    targetUserId,
  });
}

// Restore (unhide) — endpoint accepts an array even for size-1 writes,
// so a future "Restore all" button can reuse the same wrapper without
// an API change. BE 400s with `already visible` / `already restored`
// are silent successes; caller swallows those.
export async function restoreTimelineStories(
  storyIds: string[],
  targetUserId: string,
): Promise<void> {
  await api.post<Envelope<unknown>>(`/api/stories/timeline/restore`, {
    storyIds,
    targetUserId,
  });
}

// Collapses thread duplicates (BE returns one row per reply) and re-buckets
// each cover into the year of its own dateOfStory, not the reply's createdAt.
export function dedupeTimelineByThread(
  yearBuckets: TimelineYearBucket[]
): TimelineYearBucket[] {
  if (!Array.isArray(yearBuckets) || yearBuckets.length === 0) return [];

  const coverByThread = new Map<string, TimelineEntry>();
  for (const bucket of yearBuckets) {
    for (const entry of bucket.stories || []) {
      const threadId = entry?.threadId;
      if (!threadId) continue;
      const existing = coverByThread.get(threadId);
      const createdAt = entry?.latestStory?.createdAt;
      if (!existing) {
        coverByThread.set(threadId, entry);
        continue;
      }
      const existingCreated = existing.latestStory?.createdAt;
      if (createdAt && existingCreated && createdAt < existingCreated) {
        coverByThread.set(threadId, entry);
      }
    }
  }

  const bucketsByYear = new Map<number, TimelineEntry[]>();
  for (const cover of coverByThread.values()) {
    const targetYear =
      yearOf(cover?.latestStory?.dateOfStory) ??
      yearOf(cover?.latestStory?.createdAt);
    if (targetYear == null) continue;
    if (!bucketsByYear.has(targetYear)) bucketsByYear.set(targetYear, []);
    bucketsByYear.get(targetYear)!.push(cover);
  }

  const out: TimelineYearBucket[] = [];
  for (const [year, stories] of bucketsByYear.entries()) {
    stories.sort((a, b) => {
      const da = a?.latestStory?.dateOfStory || a?.latestStory?.createdAt || "";
      const db = b?.latestStory?.dateOfStory || b?.latestStory?.createdAt || "";
      return db.localeCompare(da);
    });
    out.push({ year, stories });
  }
  out.sort((a, b) => b.year - a.year);
  return out;
}

export function applyTimelineSearch(
  data: TimelineYearBucket[],
  query: string
): TimelineYearBucket[] {
  const q = query.trim().toLowerCase();
  if (!q) return data;
  return data
    .map((yd) => ({
      ...yd,
      stories: yd.stories.filter((item) => {
        const content = (
          item?.promptCard?.content?.trim() ||
          item?.latestStory?.title?.trim() ||
          item?.content?.trim() ||
          ""
        ).toLowerCase();
        const participants = item.people ?? [];
        const participantsMatch = participants.some((p) =>
          `${p.firstName ?? ""} ${p.lastName ?? ""}`
            .toLowerCase()
            .includes(q)
        );
        return content.includes(q) || participantsMatch;
      }),
    }))
    .filter((yd) => yd.stories.length > 0);
}

export function timelineTitle(entry: TimelineEntry): string {
  return (
    entry?.promptCard?.content?.trim() ||
    entry?.latestStory?.title?.trim() ||
    entry?.content?.trim() ||
    "Untitled story"
  );
}

export function timelineCover(entry: TimelineEntry): string | null {
  return (
    entry.coverImage ||
    entry.promptCard?.imageUrl ||
    entry.latestStory?.coverImage ||
    null
  );
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sept",
  "Oct",
  "Nov",
  "Dec",
];

export function timelineDateParts(
  entry: TimelineEntry
): { day: string; month: string } | null {
  const iso = entry.latestStory?.dateOfStory || entry.latestStory?.createdAt;
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = MONTHS_SHORT[d.getUTCMonth()] ?? "";
  return { day, month };
}
