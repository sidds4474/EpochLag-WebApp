import { NextResponse } from "next/server";

// Calendly availability lookup — server-side proxy.
//
// Why a server route:
//   The Calendly token is a secret. The browser must never see it.
//   This route lives on our server, holds the token, talks to Calendly,
//   and returns a slim JSON shape the client can render.
//
// Flow:
//   1. Resolve the event type URI once (cached across requests).
//      - GET /users/me          → authenticated user URI (Isabel's)
//      - GET /event_types?user= → list of event types for that user
//      - Filter by slug (`CALENDLY_EVENT_SLUG`) → event type URI
//   2. For the requested date range:
//      - GET /event_type_available_times?event_type=URI&start_time=A&end_time=B
//   3. Group slots by local date (YYYY-MM-DD) in the viewer's timezone,
//      so the client's calendar can disable days with zero slots and the
//      slot panel can show the right times per day.
//
// Caching:
//   - Event type URI cached for the lifetime of the server process.
//   - Availability cached for 60s per (startISO, endISO, tz).
//   - Response Cache-Control header lets the browser + CDN share loads.

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CAL_API = "https://api.calendly.com";

type EventTypesResponse = {
  collection: Array<{ uri: string; slug: string; active: boolean }>;
};
type MeResponse = { resource: { uri: string } };
type AvailableTimesResponse = {
  collection: Array<{
    start_time: string; // ISO UTC
    status: "available";
    invitees_remaining?: number;
    scheduling_url?: string;
  }>;
};

// Module-level cache — persists across requests in the same server process.
let eventTypeUriCache: string | null = null;
let eventTypeResolvedAt = 0;
const EVENT_TYPE_TTL_MS = 10 * 60 * 1000; // 10 min

const availabilityCache = new Map<
  string,
  { at: number; body: AvailabilityByDate }
>();
const AVAIL_TTL_MS = 15 * 1000; // 15 sec — short enough that a slot
// filled by another visitor shows up within ~15s on this server; long
// enough to absorb repeated loads from the same session without
// re-calling Calendly.

type AvailabilityByDate = {
  tz: string;
  // "YYYY-MM-DD" → array of slots in local time
  days: Record<
    string,
    Array<{
      // ISO UTC start — what we hand back to the deep-link builder
      isoUtc: string;
      // "HH:MM" 24h in the viewer's local timezone
      localTime: string;
      spotsRemaining?: number;
    }>
  >;
};

async function resolveEventTypeUri(token: string, slug: string): Promise<string> {
  const now = Date.now();
  if (eventTypeUriCache && now - eventTypeResolvedAt < EVENT_TYPE_TTL_MS) {
    return eventTypeUriCache;
  }
  const meRes = await fetch(`${CAL_API}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!meRes.ok) {
    throw new Error(`Calendly /users/me ${meRes.status}`);
  }
  const me = (await meRes.json()) as MeResponse;
  const userUri = me.resource.uri;

  const etRes = await fetch(
    `${CAL_API}/event_types?user=${encodeURIComponent(userUri)}&active=true&count=100`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    },
  );
  if (!etRes.ok) {
    throw new Error(`Calendly /event_types ${etRes.status}`);
  }
  const et = (await etRes.json()) as EventTypesResponse;
  const match = et.collection.find((e) => e.slug === slug);
  if (!match) {
    throw new Error(`Calendly event type not found for slug=${slug}`);
  }
  eventTypeUriCache = match.uri;
  eventTypeResolvedAt = now;
  return match.uri;
}

async function fetchAvailableTimes(
  token: string,
  eventTypeUri: string,
  startIso: string,
  endIso: string,
): Promise<AvailableTimesResponse> {
  const url = new URL(`${CAL_API}/event_type_available_times`);
  url.searchParams.set("event_type", eventTypeUri);
  url.searchParams.set("start_time", startIso);
  url.searchParams.set("end_time", endIso);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Calendly /event_type_available_times ${res.status}`);
  }
  return (await res.json()) as AvailableTimesResponse;
}

function groupByLocalDate(
  slots: AvailableTimesResponse["collection"],
  tz: string,
): AvailabilityByDate["days"] {
  const days: AvailabilityByDate["days"] = {};
  // Intl formatters keyed by timezone give us correct wall-clock values
  // regardless of the server's own tz.
  const dayFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const timeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  for (const s of slots) {
    const d = new Date(s.start_time);
    const dateKey = dayFmt.format(d); // en-CA → YYYY-MM-DD
    const localTime = timeFmt.format(d); // en-GB 24h → HH:MM
    (days[dateKey] ??= []).push({
      isoUtc: s.start_time,
      localTime,
      spotsRemaining: s.invitees_remaining,
    });
  }
  // Sort each day's slots chronologically (Calendly returns sorted but
  // belt-and-braces).
  for (const k of Object.keys(days)) {
    days[k]!.sort((a, b) => a.isoUtc.localeCompare(b.isoUtc));
  }
  return days;
}

function dayDeltaIsoPair(startDate: string, endDate: string) {
  // startDate/endDate = YYYY-MM-DD in the viewer's tz. Convert to UTC
  // ISO boundaries that cover those dates INCLUSIVELY — we go a full day
  // before and after so no local-timezone slots on the edges are missed,
  // then the client filters by local-day key.
  const [sY, sM, sD] = startDate.split("-").map(Number);
  const [eY, eM, eD] = endDate.split("-").map(Number);
  const startUtc = new Date(Date.UTC(sY, sM - 1, sD - 1, 0, 0, 0));
  const endUtc = new Date(Date.UTC(eY, eM - 1, eD + 1, 0, 0, 0));
  return { startIso: startUtc.toISOString(), endIso: endUtc.toISOString() };
}

export async function GET(request: Request) {
  const token = process.env.CALENDLY_TOKEN;
  const slug = process.env.CALENDLY_EVENT_SLUG;
  if (!token || !slug) {
    return NextResponse.json(
      { error: "Calendly not configured" },
      { status: 503 },
    );
  }
  const { searchParams } = new URL(request.url);
  const start = searchParams.get("start"); // YYYY-MM-DD, viewer local
  const end = searchParams.get("end"); // YYYY-MM-DD, viewer local
  const tz = searchParams.get("tz") || "UTC"; // IANA tz name
  if (!start || !end || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return NextResponse.json({ error: "bad params" }, { status: 400 });
  }

  const { startIso, endIso } = dayDeltaIsoPair(start, end);
  const cacheKey = `${startIso}|${endIso}|${tz}`;
  const cached = availabilityCache.get(cacheKey);
  const now = Date.now();
  if (cached && now - cached.at < AVAIL_TTL_MS) {
    return NextResponse.json(cached.body, {
      // no-store so the browser/CDN never serves a cached availability
// response — we handle freshness in the module-level cache above.
headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    const eventTypeUri = await resolveEventTypeUri(token, slug);
    // Calendly caps a single `event_type_available_times` window at 7
    // days AND requires `start_time` to be strictly in the future, so
    // the first chunk starts at `now + 1 minute` even if the caller
    // asked for a start date in the past.
    const nowPlusMin = new Date(Date.now() + 60_000);
    const absoluteStart = new Date(
      Math.max(nowPlusMin.getTime(), new Date(startIso).getTime()),
    );
    const hardEnd = new Date(endIso);
    const CHUNK_MS = 7 * 24 * 60 * 60 * 1000;
    const chunks: Array<[string, string]> = [];
    let cursor = absoluteStart;
    while (cursor < hardEnd) {
      const chunkEnd = new Date(
        Math.min(cursor.getTime() + CHUNK_MS, hardEnd.getTime()),
      );
      chunks.push([cursor.toISOString(), chunkEnd.toISOString()]);
      cursor = chunkEnd;
    }
    const all: AvailableTimesResponse["collection"] = [];
    for (const [a, b] of chunks) {
      const r = await fetchAvailableTimes(token, eventTypeUri, a, b);
      all.push(...r.collection);
    }
    const body: AvailabilityByDate = {
      tz,
      days: groupByLocalDate(all, tz),
    };
    availabilityCache.set(cacheKey, { at: now, body });
    return NextResponse.json(body, {
      // no-store so the browser/CDN never serves a cached availability
// response — we handle freshness in the module-level cache above.
headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
