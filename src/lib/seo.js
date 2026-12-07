// SEO helpers: slugs, canonical URLs, and JSON-LD builders shared by the
// homepage, room pages, the sitemap, and the build-time Jev quality gate.
// Pure functions only - no fetch, no env, no SvelteKit runtime imports - so
// tests and scripts can use them anywhere.

export const SITE_NAME = "SnellView";
export const LIBRARY_NAME = "Snell Library";
export const UNIVERSITY_NAME = "Northeastern University";

export const DEFAULT_TITLE =
  "Snell Library Study Rooms: Live Availability | SnellView";
export const DEFAULT_DESCRIPTION =
  "See which Northeastern Snell Library study rooms are free right now. Live availability for group and silent study rooms, capacity, and one-tap booking - faster than the LibCal calendar.";

/**
 * Kebab-case slug from a room name: "Group Study 130S" -> "group-study-130s".
 *
 * @param {string} name
 * @returns {string}
 */
export function slugify(name) {
  return String(name ?? "")
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * URL slug for a library room. Rooms carry a LibCal eid; disambiguated
 * duplicates get "-{eid}" appended by roomIndex().
 *
 * @param {{ name: string, eid?: number }} room
 * @returns {string}
 */
export function roomSlug(room) {
  return slugify(room.name);
}

/**
 * Map of slug -> room over the full room list. Duplicate names (possible when
 * LibCal has two rooms with the same title) are disambiguated by appending
 * the LibCal eid to the second and later occurrences.
 *
 * @param {Array<{ name: string, eid?: number }>} rooms
 * @returns {Map<string, object>}
 */
export function roomIndex(rooms) {
  const bySlug = new Map();
  for (const room of rooms) {
    let slug = roomSlug(room);
    if (bySlug.has(slug)) slug = `${slug}-${room.eid}`;
    bySlug.set(slug, room);
  }
  return bySlug;
}

/**
 * Resolve a slug back to a room (also accepts the "-{eid}" suffix form).
 *
 * @param {Array<object>} rooms
 * @param {string} slug
 * @returns {object | null}
 */
export function findRoomBySlug(rooms, slug) {
  if (!slug) return null;
  const index = roomIndex(rooms);
  return index.get(slug) ?? index.get(slug.replace(/-\d+$/, "")) ?? null;
}

/** @param {string} path */
export function absoluteUrl(origin, path) {
  return `${String(origin).replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * WebSite JSON-LD with a SearchAction so Google can offer site search.
 *
 * @param {{ url: string }} opts
 */
export function websiteJsonLd({ url }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url,
    description: DEFAULT_DESCRIPTION,
  };
}

/**
 * BreadcrumbList JSON-LD. items: [{ name, url }] with url absolute.
 *
 * @param {{ items: Array<{ name: string, url: string }> }} opts
 */
export function breadcrumbJsonLd({ items }) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * FAQPage JSON-LD. Not a SERP rich-result play (Google limited those to
 * gov/health in 2023) - this is for LLM/answer-engine citation.
 *
 * @param {{ faqs: Array<{ q: string, a: string }> }} opts
 */
export function faqJsonLd({ faqs }) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };
}

/**
 * A study room as schema.org Place contained in Snell Library.
 *
 * @param {{ room: { name: string, grouping?: string, capacity?: number | null }, url: string }} opts
 */
export function roomJsonLd({ room, url }) {
  const place = {
    "@context": "https://schema.org",
    "@type": "Place",
    name: `${room.name} - ${LIBRARY_NAME}`,
    url,
    isAccessibleForFree: true,
    containedInPlace: {
      "@type": "Library",
      name: LIBRARY_NAME,
      containedInPlace: {
        "@type": "EducationalOrganization",
        name: UNIVERSITY_NAME,
      },
    },
  };
  if (room.capacity) place.maximumAttendeeCapacity = room.capacity;
  if (room.grouping)
    place.additionalProperty = {
      "@type": "PropertyValue",
      name: "Area",
      value: room.grouping,
    };
  return place;
}

// Room-page content builders. Shared by the room route (renders them) and the
// Jev SEO gate (audits them), so what ships is exactly what was checked.
// Booking-policy facts are the published Northeastern library rules; keep them
// in sync with library.northeastern.edu/ideas/rooms-spaces if they change.

const BOOKING_RULES = [
  "Book up to 1 week ahead",
  "30 minutes minimum, 3 hours maximum per booking",
  "At most 3 hours per day and 3 reservations per week",
  "Rooms are released if you are more than 15 minutes late",
];

// Per-area facts from the library's published rooms-and-spaces pages. What
// makes one room page genuinely different from another is the combination of
// area, floor, capacity, and that day's live free blocks.
const AREA_DESCRIPTIONS = {
  "Group Study Rooms":
    "Group study rooms and CoLabs for collaborative work. All group study rooms have monitors to plug a laptop into; CoLab rooms add a whiteboard and a screen with AV capabilities. Monitor adapters can be borrowed from ITS vending machines.",
  "Graduate Group Study Rooms":
    "Group study rooms on the third floor of Snell Library, reserved for graduate and doctoral students. Same monitors and booking system as the general group rooms.",
  "Individual Study":
    "Individual study rooms with a desk and chair for solo work, bookable by any Northeastern student like the group rooms.",
  "Individual Silent Study":
    "Silent individual study rooms on the fourth floor, for people who want zero conversation. During overnight study hours these rooms are first-come, first-served rather than bookable.",
};

export function areaDescription(grouping) {
  return AREA_DESCRIPTIONS[grouping] ?? "";
}

/**
 * Snell room numbers encode the floor: 0xx is the lower level, then the
 * leading digit is the floor (130K -> 1st, 320A -> 3rd, 471 -> 4th). This
 * matches LibCal's own page titles ("Group Study 130K (Snell Library: 1st
 * Floor)").
 *
 * @param {string} name
 * @returns {string | null}
 */
export function floorFromRoomName(name) {
  const m = String(name ?? "").match(/(\d+)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  if (n < 100) return "Lower Level";
  const floor = Math.floor(n / 100);
  if (floor >= 1 && floor <= 4) return `Floor ${floor}`;
  return null;
}

/**
 * Per-room context against the whole library for a given day: rank by free
 * minutes, area rank, and library/area medians. This is the fact that makes
 * each room page say something no other page says - and it changes daily.
 *
 * @param {Array<{ eid?: number|string, name: string, grouping?: string, ranges?: Array<{start: string, end: string}> }>} allRooms
 * @param {{ eid?: number|string, name: string, grouping?: string, ranges?: Array<{start: string, end: string}> }} room
 */
export function roomContext(allRooms, room) {
  const withStats = allRooms.map((r) => ({
    eid: r.eid ?? r.name,
    name: r.name,
    grouping: r.grouping,
    freeMinutes: roomStats(r.ranges).freeMinutes,
  }));
  const byId = (list) =>
    [...list].sort((a, b) => b.freeMinutes - a.freeMinutes);
  const ranked = byId(withStats);
  const median = (list) => {
    if (list.length === 0) return 0;
    const sorted = [...list].map((e) => e.freeMinutes).sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2
      ? sorted[mid]
      : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  };

  const areaPeers = withStats.filter((r) => r.grouping === room.grouping);
  const areaRanked = byId(areaPeers);
  const own = withStats.find((r) => r.eid === (room.eid ?? room.name)) ?? {
    freeMinutes: roomStats(room.ranges).freeMinutes,
  };

  return {
    rank: ranked.findIndex((r) => r.eid === own.eid) + 1,
    total: ranked.length,
    areaRank: areaRanked.findIndex((r) => r.eid === own.eid) + 1,
    areaTotal: areaRanked.length,
    libraryMedianMinutes: median(ranked),
    areaMedianMinutes: median(areaPeers),
    freeMinutes: own.freeMinutes,
  };
}

/**
 * Best currently-open alternatives to a room: same area first, then the
 * same floor, ranked by open time today. For a fully-booked room this is
 * the most useful thing its page can say - and it is unique per room per day.
 *
 * @param {Array<{ eid?: number|string, name: string, grouping?: string, ranges?: Array<{start: string, end: string}> }>} allRooms
 * @param {{ eid?: number|string, name: string, grouping?: string, ranges?: Array<{start: string, end: string}> }} room
 * @param {number} [max]
 */
export function roomAlternatives(allRooms, room, max = 3) {
  const floor = floorFromRoomName(room.name);
  const scored = allRooms
    .filter((r) => (r.eid ?? r.name) !== (room.eid ?? room.name))
    .map((r) => {
      const stats = roomStats(r.ranges);
      return {
        name: r.name,
        grouping: r.grouping,
        freeMinutes: stats.freeMinutes,
        firstStart: stats.firstStart,
      };
    })
    .filter((r) => r.freeMinutes > 0)
    .sort((a, b) => b.freeMinutes - a.freeMinutes);

  const sameArea = scored.filter((r) => r.grouping === room.grouping);
  const sameFloor = scored.filter(
    (r) => r.grouping !== room.grouping && floorFromRoomName(r.name) === floor,
  );
  const seen = new Set();
  const picked = [];
  // Floor-local alternatives first (a student whose room is taken wants the
  // nearest option), then same-area rooms elsewhere in the building.
  for (const r of [...sameFloor, ...sameArea]) {
    if (seen.has(r.name)) continue;
    seen.add(r.name);
    picked.push(r);
    if (picked.length >= max) break;
  }
  return picked;
}

/**
 * Ordinal 1 -> '1st', 12 -> '12th'.
 *
 * @param {number} n
 */
export function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

/**
 * Prose form for sentences: 'Floor 3' -> 'the 3rd floor'.
 *
 * @param {string | null} floor
 * @returns {string | null}
 */
export function floorProse(floor) {
  if (!floor) return null;
  if (floor === "Lower Level") return "the lower level";
  const n = Number(floor.split(" ")[1]);
  const ord = ["1st", "2nd", "3rd", "4th"][n - 1] ?? `${n}th`;
  return `the ${ord} floor`;
}

/**
 * Computed per-room, per-day availability facts. This is the uniquely
 * valuable data: it changes with every refresh and differs room to room.
 *
 * @param {Array<{ start: string, end: string }>} ranges
 */
export function roomStats(ranges) {
  if (!Array.isArray(ranges) || ranges.length === 0) {
    return { blocks: 0, freeMinutes: 0, firstStart: null, longestMinutes: 0 };
  }
  let freeMinutes = 0;
  let longestMinutes = 0;
  let firstStart = ranges[0].start;
  for (const r of ranges) {
    const mins = Math.round(
      (new Date(r.end.replace(" ", "T")) -
        new Date(r.start.replace(" ", "T"))) /
        60000,
    );
    if (mins > 0) {
      freeMinutes += mins;
      longestMinutes = Math.max(longestMinutes, mins);
    }
    if (r.start < firstStart) firstStart = r.start;
  }
  return { blocks: ranges.length, freeMinutes, firstStart, longestMinutes };
}

/**
 * @param {{ name: string, grouping?: string, capacity?: number | null }} room
 * @returns {{ title: string, description: string }}
 */
export function roomPageMeta(room) {
  const cap = room.capacity ? ` Capacity ${room.capacity}.` : "";
  const where = room.grouping ? ` in ${room.grouping}` : "";
  return {
    title: `${room.name}: Live Availability${room.capacity ? ` & Capacity ${room.capacity}` : ""} | SnellView`,
    description: `Is ${room.name} free today? Live availability${where} at Northeastern Snell Library${cap} Book ${room.name} in one tap - no LibCal calendar digging.`,
  };
}

/**
 * @param {{ name: string, grouping?: string, capacity?: number | null }} room
 * @returns {Array<{ q: string, a: string }>}
 */
export function roomFaqs(room) {
  const floorProseText = floorProse(floorFromRoomName(room.name));
  const stats = roomStats(room.ranges);
  const where =
    room.grouping && floorProseText
      ? ` in ${room.grouping} on ${floorProseText}`
      : "";
  const freeNow = stats.blocks > 0;
  const faqs = [
    {
      q: `How do I book ${room.name}?`,
      a: `Use the Book button on this page to open the Northeastern LibCal booking page for ${room.name}, sign in with your Northeastern credentials, pick a time, and submit. You'll get an email confirmation.`,
    },
    {
      q: `Is ${room.name} free right now?`,
      a: freeNow
        ? `Yes - ${room.name} currently has ${stats.blocks} open ${stats.blocks === 1 ? "block" : "blocks"} today totalling ${(stats.freeMinutes / 60).toFixed(1)} hours, first opening at ${stats.firstStart}, each with a one-tap booking link above.`
        : `Not right now - ${room.name} shows no open blocks for the rest of today. Availability refreshes throughout the day as bookings change, and the best currently-open alternatives are listed on this page.`,
    },
    {
      q: `Where is ${room.name}?`,
      a: floorProseText
        ? `${room.name} is on ${floorProseText} of Snell Library at Northeastern University${
            room.grouping ? `, in the ${room.grouping.toLowerCase()} area` : ""
          }.`
        : `${room.name} is at Northeastern Snell Library${room.grouping ? ` in ${room.grouping}` : ""}.`,
    },
    {
      q: `What are the booking rules for ${room.name}?`,
      a: BOOKING_RULES.join(". ") + ".",
    },
  ];
  if (room.capacity) {
    faqs.push({
      q: `How many people fit in ${room.name}?`,
      a: `${room.name} seats ${room.capacity} people${where} at Northeastern Snell Library.`,
    });
  }
  return faqs;
}

/**
 * Plain-text body the Jev gate audits: the facts a room page actually states.
 * Includes that day's live ranges and library-wide context when available -
 * the audited body must match what the route renders, or the gate is
 * checking a fiction.
 *
 * @param {{ name: string, grouping?: string, capacity?: number | null, ranges?: Array<{ start: string, end: string }> }} room
 * @param {ReturnType<typeof roomContext>} [context]
 * @param {ReturnType<typeof roomAlternatives>} [alternatives]
 */
export function roomPageBody(room, context, alternatives) {
  const floorProseText = floorProse(floorFromRoomName(room.name));
  const stats = roomStats(room.ranges);
  const lines = [
    `${room.name}${floorProseText ? ` is on ${floorProseText} of Snell Library` : " is at Northeastern Snell Library"}${
      room.grouping ? `, in the ${room.grouping} area` : ""
    }.`,
  ];
  const area = areaDescription(room.grouping);
  if (area) lines.push(area);
  if (room.capacity) lines.push(`It seats ${room.capacity} people.`);
  if (stats.blocks > 0) {
    const hrs = (stats.freeMinutes / 60).toFixed(1);
    lines.push(
      `Today it is free for ${hrs} hours across ${stats.blocks} separate ${stats.blocks === 1 ? "block" : "blocks"}, first opening at ${stats.firstStart}, longest single free block ${stats.longestMinutes} minutes.`,
    );
    lines.push(
      `Free today: ${room.ranges.map((r) => `${r.start} to ${r.end}`).join(", ")}.`,
    );
  } else {
    lines.push(
      "Today it currently shows no open blocks; availability refreshes throughout the day.",
    );
  }
  if (context && context.total > 1 && context.rank > 0) {
    lines.push(
      `Compared with the rest of the library today, ${room.name} ranks ${ordinal(
        context.rank,
      )} of ${context.total} bookable rooms by open time` +
        (context.areaTotal > 1 && context.areaRank > 0
          ? `, and ${ordinal(context.areaRank)} of ${context.areaTotal} ${room.grouping ? room.grouping.toLowerCase() : "rooms"}`
          : "") +
        `; the library-wide median is ${(context.libraryMedianMinutes / 60).toFixed(1)} hours of open time.`,
    );
  }
  if (alternatives && alternatives.length > 0) {
    lines.push(
      `If ${room.name} is taken, the best open alternatives today are ${alternatives
        .map(
          (a) =>
            `${a.name} (${(a.freeMinutes / 60).toFixed(1)}h free, first open at ${a.firstStart})`,
        )
        .join(", ")}.`,
    );
  }
  lines.push(`Booking rules: ${BOOKING_RULES.join("; ")}.`);
  for (const faq of roomFaqs(room)) lines.push(`${faq.q} ${faq.a}`);
  return lines.join(" ");
}
