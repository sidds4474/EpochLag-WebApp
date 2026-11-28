// Circles data layer. Two independent BE surfaces:
//   /api/circles/*       — ring people + groups + per-person detail
//   /api/family-tree/*   — genealogical tree
// Independently cached, independently invalidated. Freshness TTLs follow
// mobile: 60s for circles, 30s for family tree.

import { api } from "../api/client";

type Envelope<T> = { success: boolean; message?: string; data: T };

// ---------------- /api/circles ----------------

export type CirclePerson = {
  _id: string;
  firstName: string;
  lastName?: string;
  profilePicture: string | null;
  relationshipLabel?: string | null;
  updatedAt?: string | null;
};

export type CircleGroupSummary = {
  _id: string;
  name: string;
  groupPhotoUrl?: string | null;
  memberCount: number;
  // BE sends `totalLags` on the groups list (matches the group-detail
  // field name); `lagCount` is kept as a legacy alias for environments
  // still returning the older key. GroupsPanel reads `lagCount` after
  // the fetcher normalizes.
  lagCount: number;
  totalLags?: number;
  members?: Array<{
    _id: string;
    firstName?: string;
    lastName?: string;
    profilePicture?: string | null;
  }>;
};

export type CirclesFeed = {
  people: CirclePerson[];
  groups: CircleGroupSummary[];
};

export async function fetchCircles(): Promise<CirclesFeed> {
  const res = await api.get<Envelope<CirclesFeed>>("/api/circles");
  return {
    people: res.data?.people ?? [],
    // Normalize the lag count: BE returns `totalLags` on the groups
    // list but the FE panel reads `lagCount`. Alias one into the other
    // so the subtext ("X people · Y Lags") always renders a number.
    groups: (res.data?.groups ?? []).map((g) => ({
      ...g,
      lagCount: g.lagCount ?? g.totalLags ?? 0,
    })),
  };
}

// ---------------- Person detail ----------------
// BE shape (confirmed via /api/circles/people/:id):
//   { person, relationship, totalLags, sharedThreadCount, inspoCards[] }

export type CircleSongHighlight = {
  trackName?: string | null;
  artistName?: string | null;
  previewUrl?: string | null;
  artworkUrl?: string | null;
};

export type CirclePlaceHighlight = {
  city?: string | null;
  country?: string | null;
  formattedAddress?: string | null;
  placeId?: string | null;
  lat?: number;
  lng?: number;
};

export type CircleRelationship = {
  myLabel?: string | null;
  theirLabel?: string | null;
  song?: CircleSongHighlight | null;
  metOn?: string | null;
  metOnPrecision?: "year" | "month" | "day" | string | null;
  metPlace?: CirclePlaceHighlight | null;
  iconUrl?: string | null;
  coverImageUrl?: string | null;
  updatedAt?: string | null;
};

export type CirclePersonSummary = {
  _id: string;
  firstName: string;
  lastName?: string;
  profilePicture: string | null;
  epochlagID?: string;
  isFriend?: boolean;
  updatedAt?: string | null;
};

export type CirclePrompt = {
  _id: string;
  content: string;
  imageUrl?: string | null;
  icon?: string | null;
  type?: string;
};

export type CirclePersonDetail = {
  person: CirclePersonSummary;
  relationship: CircleRelationship;
  totalLags: number;
  sharedThreadCount?: number;
  inspoCards?: CirclePrompt[];
  inspoSource?: string;
};

// Shape of one `promptCards[]` item returned by
// GET /api/circles/people/:id/lags. Each item represents a thread (grouped
// around a prompt) with its most recent story preview.
export type CirclePersonLag = {
  _id: string; // thread id
  promptCard?: {
    _id?: string;
    content?: string | null;
    title?: string | null;
    isTitleAvailable?: boolean;
    imageUrl?: string | null;
    note?: string | null;
    cardType?: "INSPO" | "CUSTOM" | string;
  } | null;
  latestStory?: {
    _id?: string;
    content?: string;
    createdAt?: string;
    totalLikes?: number;
    totalComments?: number;
  } | null;
  people?: Array<{
    _id: string;
    firstName?: string;
    lastName?: string;
    profilePicture?: string | null;
  }>;
  totalPeople?: number;
  totalStories?: number;
  latestActivity?: string;
  displayDate?: string;
  mediaIndicators?: {
    hasImages?: boolean;
    hasAudio?: boolean;
    hasVideo?: boolean;
  };
  isBookmarked?: boolean;
};

// Short-lived cache so a prewarm fetch (from e.g. NodeActionCard) can hand
// the loaded payload to the person page without a second round-trip.
const personDetailCache = new Map<
  string,
  { data: CirclePersonDetail; at: number }
>();
const PERSON_DETAIL_TTL_MS = 30_000;

export async function fetchCirclePerson(
  userId: string,
): Promise<CirclePersonDetail> {
  const hit = personDetailCache.get(userId);
  if (hit && Date.now() - hit.at < PERSON_DETAIL_TTL_MS) {
    return hit.data;
  }
  const res = await api.get<Envelope<CirclePersonDetail>>(
    `/api/circles/people/${userId}`,
  );
  personDetailCache.set(userId, { data: res.data, at: Date.now() });
  return res.data;
}

export function prewarmCirclePerson(userId: string): void {
  if (!userId) return;
  const hit = personDetailCache.get(userId);
  if (hit && Date.now() - hit.at < PERSON_DETAIL_TTL_MS) return;
  fetchCirclePerson(userId).catch(() => {});
}

export type CirclePersonLagsPage = {
  cards: CirclePersonLag[];
  currentPage: number;
  totalPages: number;
  totalCount: number;
};

// ---------------- Group detail ----------------
// GET /api/circles/groups/:id returns a shape close to the person detail
// but with group-specific fields. `shared highlights` have no label/date/
// place — groups only expose song + iconUrl.

export type CircleGroupMember = {
  _id: string;
  firstName?: string;
  lastName?: string;
  profilePicture?: string | null;
  epochlagID?: string;
};

export type CircleGroupSummaryInner = {
  _id: string;
  name: string;
  memberCount: number;
  members?: CircleGroupMember[];
  groupPhotoUrl?: string | null;
  owner?: {
    _id: string;
    firstName?: string;
    lastName?: string;
    profilePicture?: string | null;
  } | null;
  song?: CircleSongHighlight | null;
  iconUrl?: string | null;
  coverImageUrl?: string | null;
  totalLags?: number;
};

export type CircleGroupDetail = {
  group: CircleGroupSummaryInner;
  inspoCards?: CirclePrompt[];
  inspoSource?: string;
};

export async function fetchCircleGroup(
  groupId: string,
): Promise<CircleGroupDetail> {
  const res = await api.get<Envelope<CircleGroupDetail>>(
    `/api/circles/groups/${groupId}`,
  );
  return res.data;
}

export async function fetchCircleGroupLags(
  groupId: string,
  page = 1,
  limit = 20,
): Promise<CirclePersonLagsPage> {
  // BE returns the same promptCards shape used by person lags, so reuse the
  // CirclePersonLag type and CirclePersonLagsPage helper.
  const res = await api.get<
    Envelope<{
      pagination?: {
        currentPage?: number;
        totalPages?: number;
        totalCount?: number;
      };
      promptCards?: CirclePersonLag[];
    }>
  >(`/api/circles/groups/${groupId}/lags?page=${page}&limit=${limit}`);
  const cards = res.data?.promptCards;
  const pagination = res.data?.pagination;
  return {
    cards: Array.isArray(cards) ? cards : [],
    currentPage: pagination?.currentPage ?? page,
    totalPages: pagination?.totalPages ?? 1,
    totalCount: pagination?.totalCount ?? 0,
  };
}

export async function fetchCirclePersonLags(
  userId: string,
  page = 1,
  limit = 20,
): Promise<CirclePersonLagsPage> {
  const res = await api.get<
    Envelope<{
      pagination?: {
        currentPage?: number;
        totalPages?: number;
        totalCount?: number;
        limit?: number;
      };
      promptCards?: CirclePersonLag[];
    }>
  >(`/api/circles/people/${userId}/lags?page=${page}&limit=${limit}`);
  const cards = res.data?.promptCards;
  const pagination = res.data?.pagination;
  return {
    cards: Array.isArray(cards) ? cards : [],
    currentPage: pagination?.currentPage ?? page,
    totalPages: pagination?.totalPages ?? 1,
    totalCount: pagination?.totalCount ?? 0,
  };
}

// ---------------- Options + icons (session-cached) ----------------

export type RelationshipOption = {
  slug: string;
  displayName: string;
  order?: number;
};

export type CircleOptions = {
  relationships: RelationshipOption[];
  labelMaxLength: number;
};

export type CircleIcon = {
  _id: string;
  tag?: string;
  url: string;
};

let cachedOptions: CircleOptions | null = null;
let cachedIcons: CircleIcon[] | null = null;

const FALLBACK_RELATIONSHIPS: RelationshipOption[] = [
  { slug: "Sibling", displayName: "Sibling" },
  { slug: "Mom", displayName: "Mom" },
  { slug: "Dad", displayName: "Dad" },
  { slug: "Grandma", displayName: "Grandma" },
  { slug: "Grandpa", displayName: "Grandpa" },
  { slug: "Best friend", displayName: "Best friend" },
  { slug: "Partner", displayName: "Partner" },
  { slug: "Cousin", displayName: "Cousin" },
];

export async function fetchCircleOptions(): Promise<CircleOptions> {
  if (cachedOptions) return cachedOptions;
  try {
    const res = await api.get<Envelope<unknown>>("/api/circles/options");
    const d = res.data as {
      relationships?: RelationshipOption[];
      labelMaxLength?: number;
    } | null;
    const opts: CircleOptions = {
      relationships: Array.isArray(d?.relationships)
        ? d!.relationships!
        : FALLBACK_RELATIONSHIPS,
      labelMaxLength: d?.labelMaxLength ?? 60,
    };
    cachedOptions = opts;
    return opts;
  } catch {
    // Fallback if endpoint 404s / errors — mobile parity.
    return { relationships: FALLBACK_RELATIONSHIPS, labelMaxLength: 60 };
  }
}

export async function fetchCircleIcons(): Promise<CircleIcon[]> {
  if (cachedIcons) return cachedIcons;
  const res = await api.get<Envelope<unknown>>("/api/icons");
  const d = res.data as unknown;
  let list: CircleIcon[] = [];
  if (Array.isArray(d)) list = d as CircleIcon[];
  else if (d && typeof d === "object") {
    for (const key of ["icons", "items", "data"]) {
      const maybe = (d as Record<string, unknown>)[key];
      if (Array.isArray(maybe)) {
        list = maybe as CircleIcon[];
        break;
      }
    }
  }
  cachedIcons = list;
  return list;
}

// ---------------- PATCH (diff-based) ----------------

export type CirclePersonPatch = Partial<{
  relationship: string | null;
  song: CircleSongHighlight | null;
  metOn: string | null;
  metOnPrecision: string | null;
  metPlace: CirclePlaceHighlight | null;
  iconUrl: string | null;
  // Remove cover path uses the same PATCH endpoint with null — null clears.
  coverImageUrl: string | null;
}>;

export async function patchCirclePerson(
  userId: string,
  patch: CirclePersonPatch,
): Promise<void> {
  await api.patch(`/api/circles/people/${userId}`, patch);
}

export type CircleGroupPatch = Partial<{
  song: CircleSongHighlight | null;
  iconUrl: string | null;
}>;

export async function patchCircleGroup(
  groupId: string,
  patch: CircleGroupPatch,
): Promise<void> {
  await api.patch(`/api/circles/groups/${groupId}`, patch);
}

// ---------------- Cover image flow ----------------
// Three-step direct-to-Cloudinary upload:
//   1. POST /api/circles/people/:id/cover/upload-params → signed params
//   2. POST uploadUrl (multipart to Cloudinary)         → { secure_url, public_id }
//   3. POST /api/circles/people/:id/cover/confirm       → { hostedUrl }
// Remove uses the existing patchCirclePerson with coverImageUrl: null.

export type CoverUploadParams = {
  uploadUrl: string;
  // BE returns the Cloudinary signed params under `cloudinaryParams`.
  cloudinaryParams: Record<string, string>;
  // BE also pre-mints the publicId it will look for on confirm, so we
  // pass it back verbatim in step 3 rather than reading it from the
  // Cloudinary response.
  publicId: string;
  expiresAt?: string;
};

export async function fetchCoverUploadParams(
  userId: string,
  input: { fileName: string; fileSize: number; mimeType: string },
): Promise<CoverUploadParams> {
  const res = await api.post<Envelope<CoverUploadParams>>(
    `/api/circles/people/${userId}/cover/upload-params`,
    input,
  );
  return res.data;
}

type CloudinaryUploadResponse = {
  secure_url: string;
  public_id: string;
};

export async function uploadToCloudinaryRaw(
  uploadUrl: string,
  params: Record<string, string>,
  file: File | Blob,
): Promise<CloudinaryUploadResponse> {
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) {
    form.append(key, value);
  }
  form.append("file", file);
  const res = await fetch(uploadUrl, { method: "POST", body: form });
  if (!res.ok) {
    throw new Error(`Cloudinary upload failed (${res.status})`);
  }
  return (await res.json()) as CloudinaryUploadResponse;
}

export type CoverUploadErrorCode =
  | "NOT_IN_CIRCLE"
  | "COVER_NOT_OWNED"
  | "COVER_NOT_FOUND"
  | "COVER_INVALID"
  | "COVER_VERIFY_FAILED";

export function coverErrorMessage(code: string | undefined | null): string {
  switch (code) {
    case "NOT_IN_CIRCLE":
      return "This person isn't in your circle anymore.";
    case "COVER_NOT_OWNED":
      return "That upload isn't yours — please try again.";
    case "COVER_NOT_FOUND":
      return "Upload didn't land. Please try again.";
    case "COVER_INVALID":
      return "That cover couldn't be saved. Try again.";
    case "COVER_VERIFY_FAILED":
      return "We couldn't verify that upload. Try again.";
    default:
      return "Please try again";
  }
}

// ---------------- Family Tree ----------------
// Powered by /api/family-tree/*. Independently cached from /api/circles.

export type FamilyTreePerson = {
  _id: string;
  name: string;
  relationshipSlug?: string | null;
  profilePicture?: string | null;
  isMe?: boolean;
  isOnApp?: boolean;
  isLinked?: boolean;
  phone?: string | null;
  countryCode?: string | null;
  email?: string | null;
  linkedUserId?: string | null;
  userId?: string | null;
  accountUserId?: string | null;
  hasPendingInvite?: boolean;
  wasInvitedByMe?: boolean;
  invitedAt?: string | null;
};

export type FamilyPersonPayload = {
  name: string;
  relationshipSlug?: string;
  phone?: string | null;
  countryCode?: string;
  email?: string | null;
  linkedUserId?: string;
};

export type FamilyInvitePayload = {
  userId?: string;
  phone?: string;
  countryCode?: string;
  email?: string;
};

export type FamilyInviteResult = {
  invitedExistingUser: boolean;
  inviteToken?: string;
};

export async function fetchFamilyTree(): Promise<FamilyTreePerson[]> {
  const res = await api.get<Envelope<unknown>>("/api/family-tree");
  const d = res.data as unknown;
  if (Array.isArray(d)) return d as FamilyTreePerson[];
  if (d && typeof d === "object") {
    for (const key of ["people", "members", "items"]) {
      const maybe = (d as Record<string, unknown>)[key];
      if (Array.isArray(maybe)) return maybe as FamilyTreePerson[];
    }
  }
  return [];
}

let cachedRelationshipOptions: RelationshipOption[] | null = null;
export async function fetchRelationshipOptions(): Promise<RelationshipOption[]> {
  if (cachedRelationshipOptions) return cachedRelationshipOptions;
  const res = await api.get<Envelope<unknown>>(
    "/api/family-tree/relationship-options",
  );
  const d = res.data as unknown;
  const list: RelationshipOption[] = Array.isArray(d)
    ? (d as RelationshipOption[])
    : (() => {
        if (d && typeof d === "object") {
          for (const key of ["options", "relationshipOptions", "items"]) {
            const maybe = (d as Record<string, unknown>)[key];
            if (Array.isArray(maybe)) return maybe as RelationshipOption[];
          }
        }
        return [];
      })();
  cachedRelationshipOptions = list;
  return list;
}

export async function createFamilyPerson(
  payload: FamilyPersonPayload,
): Promise<{ person: FamilyTreePerson; created?: boolean }> {
  const res = await api.post<Envelope<unknown>>(
    "/api/family-tree/people",
    payload,
  );
  const d = res.data as unknown;
  // BE has shipped two shapes here historically: `{ person, created }` and
  // the flat person object. Normalize so the caller can just read .person.
  if (d && typeof d === "object" && "person" in d) {
    const wrapped = d as { person: FamilyTreePerson; created?: boolean };
    return { person: wrapped.person, created: wrapped.created };
  }
  return { person: d as FamilyTreePerson };
}

export async function updateFamilyPerson(
  personId: string,
  patch: Partial<FamilyPersonPayload>,
): Promise<FamilyTreePerson> {
  const res = await api.patch<Envelope<{ person: FamilyTreePerson }>>(
    `/api/family-tree/people/${personId}`,
    patch,
  );
  return res.data.person;
}

export async function deleteFamilyPerson(personId: string): Promise<void> {
  await api.delete(`/api/family-tree/people/${personId}`);
}

export async function sendFamilyInvite(
  personId: string,
  payload: FamilyInvitePayload,
): Promise<FamilyInviteResult> {
  const res = await api.post<Envelope<FamilyInviteResult>>(
    `/api/family-tree/people/${personId}/invite`,
    payload,
  );
  return res.data;
}

export type FamilyPendingShare = { storyId: string };
export async function fetchFamilyPendingShares(
  personId: string,
): Promise<FamilyPendingShare[]> {
  try {
    const res = await api.get<Envelope<unknown>>(
      `/api/family-tree/people/${personId}/pending-shares`,
    );
    const d = res.data as unknown;
    if (Array.isArray(d)) return d as FamilyPendingShare[];
    if (d && typeof d === "object") {
      const maybe = (d as Record<string, unknown>).shares;
      if (Array.isArray(maybe)) return maybe as FamilyPendingShare[];
    }
    return [];
  } catch {
    return [];
  }
}

// ---------------- Module freshness cache ----------------

export const CIRCLES_FRESHNESS_MS = 60_000;

let cachedCircles: CirclesFeed | null = null;
let circlesLoadedAt = 0;

export function getCachedCircles(): {
  data: CirclesFeed | null;
  isFresh: boolean;
} {
  const fresh = Date.now() - circlesLoadedAt < CIRCLES_FRESHNESS_MS;
  return { data: cachedCircles, isFresh: fresh && cachedCircles !== null };
}

export function setCachedCircles(data: CirclesFeed) {
  cachedCircles = data;
  circlesLoadedAt = Date.now();
}
