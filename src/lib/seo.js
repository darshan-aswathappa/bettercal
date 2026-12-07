// SEO helpers: slugs, canonical URLs, and JSON-LD builders shared by the
// homepage, room pages, the sitemap, and the build-time Jev quality gate.
// Pure functions only — no fetch, no env, no SvelteKit runtime imports — so
// tests and scripts can use them anywhere.

export const SITE_NAME = 'SnellView';
export const LIBRARY_NAME = 'Snell Library';
export const UNIVERSITY_NAME = 'Northeastern University';

export const DEFAULT_TITLE = 'Snell Library Study Rooms: Live Availability | SnellView';
export const DEFAULT_DESCRIPTION =
  'See which Northeastern Snell Library study rooms are free right now. Live availability for group and silent study rooms, capacity, and one-tap booking — faster than the LibCal calendar.';

/**
 * Kebab-case slug from a room name: "Group Study 130S" -> "group-study-130s".
 *
 * @param {string} name
 * @returns {string}
 */
export function slugify(name) {
  return String(name ?? '')
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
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
  return index.get(slug) ?? index.get(slug.replace(/-\d+$/, '')) ?? null;
}

/** @param {string} path */
export function absoluteUrl(origin, path) {
  return `${String(origin).replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * WebSite JSON-LD with a SearchAction so Google can offer site search.
 *
 * @param {{ url: string }} opts
 */
export function websiteJsonLd({ url }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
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
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * FAQPage JSON-LD. Not a SERP rich-result play (Google limited those to
 * gov/health in 2023) — this is for LLM/answer-engine citation.
 *
 * @param {{ faqs: Array<{ q: string, a: string }> }} opts
 */
export function faqJsonLd({ faqs }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: { '@type': 'Answer', text: faq.a },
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
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: `${room.name} — ${LIBRARY_NAME}`,
    url,
    isAccessibleForFree: true,
    containedInPlace: {
      '@type': 'Library',
      name: LIBRARY_NAME,
      containedInPlace: { '@type': 'EducationalOrganization', name: UNIVERSITY_NAME },
    },
  };
  if (room.capacity) place.maximumAttendeeCapacity = room.capacity;
  if (room.grouping) place.additionalProperty = { '@type': 'PropertyValue', name: 'Area', value: room.grouping };
  return place;
}

// Room-page content builders. Shared by the room route (renders them) and the
// Jev SEO gate (audits them), so what ships is exactly what was checked.
// Booking-policy facts are the published Northeastern library rules; keep them
// in sync with library.northeastern.edu/ideas/rooms-spaces if they change.

const BOOKING_RULES = [
  'Book up to 1 week ahead',
  '30 minutes minimum, 3 hours maximum per booking',
  'At most 3 hours per day and 3 reservations per week',
  'Rooms are released if you are more than 15 minutes late',
];

/**
 * @param {{ name: string, grouping?: string, capacity?: number | null }} room
 * @returns {{ title: string, description: string }}
 */
export function roomPageMeta(room) {
  const cap = room.capacity ? ` Capacity ${room.capacity}.` : '';
  const where = room.grouping ? ` in ${room.grouping}` : '';
  return {
    title: `${room.name}: Live Availability${room.capacity ? ` & Capacity ${room.capacity}` : ''} | SnellView`,
    description: `Is ${room.name} free today? Live availability${where} at Northeastern Snell Library${cap} Book ${room.name} in one tap — no LibCal calendar digging.`,
  };
}

/**
 * @param {{ name: string, grouping?: string, capacity?: number | null }} room
 * @returns {Array<{ q: string, a: string }>}
 */
export function roomFaqs(room) {
  const where = room.grouping ? ` in ${room.grouping}` : '';
  const faqs = [
    {
      q: `How do I book ${room.name}?`,
      a: `Use the Book button on this page to open the Northeastern LibCal booking page for ${room.name}, sign in with your Northeastern credentials, pick a time, and submit. You'll get an email confirmation.`,
    },
    {
      q: `Is ${room.name} free right now?`,
      a: `Yes — this page shows ${room.name}'s live availability for today, refreshed throughout the day. Free time blocks are listed above.`,
    },
    {
      q: `What are the booking rules for ${room.name}?`,
      a: BOOKING_RULES.join('. ') + '.',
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
 *
 * @param {{ name: string, grouping?: string, capacity?: number | null, ranges?: Array<{ start: string, end: string }> }} room
 */
export function roomPageBody(room) {
  const lines = [
    `${room.name}${room.grouping ? ` is in ${room.grouping}` : ''} at Northeastern Snell Library.`,
  ];
  if (room.capacity) lines.push(`It seats ${room.capacity} people.`);
  if (Array.isArray(room.ranges) && room.ranges.length > 0) {
    lines.push(
      `Free today: ${room.ranges.map((r) => `${r.start} to ${r.end}`).join(', ')}.`
    );
  }
  lines.push(`Booking rules: ${BOOKING_RULES.join('; ')}.`);
  for (const faq of roomFaqs(room)) lines.push(`${faq.q} ${faq.a}`);
  return lines.join(' ');
}

