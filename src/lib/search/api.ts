import { api } from "../api/client";
import type { PersonLike, GroupDetail } from "../connections/api";

type Envelope<T> = { success: boolean; message?: string; data: T };

export type PromptSearchResult = {
  _id: string;
  coverImage?: string | null;
  totalStories?: number;
  isBookmarked?: boolean;
  promptCard?: {
    _id?: string;
    title?: string | null;
    content?: string | null;
    imageUrl?: string | null;
    isTitleAvailable?: boolean;
  } | null;
  latestStory?: {
    title?: string | null;
    content?: string | null;
  } | null;
  people?: PersonLike[];
  participants?: PersonLike[];
  title?: string | null;
};

export type PersonSearchResult = {
  _id: string;
  firstName?: string | null;
  lastName?: string | null;
  epochlagID?: string | null;
  username?: string | null;
  profilePicture?: string | null;
  updatedAt?: string | null;
  // BE's /api/users/search response doesn't carry an `isFriend` flag,
  // but it does include the searched user's own `friends` array. We
  // check our own userId against this to decide whether the row is
  // already a connection (used by AddConnectionSheet).
  friends?: Array<string | { _id?: string } | null | undefined>;
  blockedUsers?: Array<string | { _id?: string } | null | undefined>;
};

// Helper used by Add-Connection surfaces to translate the ambiguous
// mix of (string id | populated object) that BE ships into a plain id.
export function friendListContains(
  list: PersonSearchResult["friends"],
  userId: string,
): boolean {
  if (!userId || !Array.isArray(list)) return false;
  return list.some((f) =>
    f == null
      ? false
      : typeof f === "string"
        ? f === userId
        : f._id === userId,
  );
}

export async function searchStories(query: string): Promise<PromptSearchResult[]> {
  const q = encodeURIComponent(query);
  const res = await api.get<Envelope<{ promptCards?: PromptSearchResult[] }>>(
    `/api/stories?search=${q}&page=1&limit=10&sortBy=latestActivity&sortOrder=desc`
  );
  return res.data?.promptCards ?? [];
}

export async function searchUsers(query: string): Promise<PersonSearchResult[]> {
  const q = encodeURIComponent(query);
  const res = await api.get<Envelope<PersonSearchResult[]>>(
    `/api/users/search?page=1&limit=10&query=${q}`
  );
  // Diagnostic — the Circle Add Connection sheet decides "connected"
  // from `u.isFriend` on each row; a missing flag makes every result
  // (including real friends) look addable. Log the first row's keys so
  // we can confirm whether BE is populating it.
  return res.data ?? [];
}

export function normalizeQuery(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

export function filterGroupsByQuery(
  groups: GroupDetail[],
  query: string
): GroupDetail[] {
  const q = query.toLowerCase();
  if (!q) return [];
  return groups.filter((g) => {
    if (g.name?.toLowerCase().includes(q)) return true;
    return (g.members ?? []).some((m) =>
      `${m.firstName ?? ""} ${m.lastName ?? ""}`.toLowerCase().includes(q)
    );
  });
}
