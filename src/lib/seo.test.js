import { test, expect } from 'vitest';
import {
  slugify,
  roomSlug,
  roomIndex,
  findRoomBySlug,
  absoluteUrl,
  websiteJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
  roomJsonLd,
  areaDescription,
  floorFromRoomName,
  roomStats,
  roomPageBody,
  roomContext,
  roomAlternatives,
  ordinal,
} from './seo.js';

test('slugify kebab-cases room names and strips punctuation', () => {
  expect(slugify('Group Study 130S')).toBe('group-study-130s');
  expect(slugify("O'Brien Quiet Room")).toBe('obrien-quiet-room');
  expect(slugify('  Silent   Study 200 ')).toBe('silent-study-200');
  expect(slugify(null)).toBe('');
});

test('roomIndex disambiguates duplicate names with the eid', () => {
  const rooms = [
    { name: 'Group Study 100', eid: 1 },
    { name: 'Group Study 100', eid: 2 },
    { name: 'Group Study 101', eid: 3 },
  ];
  const index = roomIndex(rooms);
  expect(index.get('group-study-100')).toBe(rooms[0]);
  expect(index.get('group-study-100-2')).toBe(rooms[1]);
  expect(index.get('group-study-101')).toBe(rooms[2]);
  expect(index.size).toBe(3);
});

test('findRoomBySlug resolves plain and eid-suffixed slugs', () => {
  const rooms = [
    { name: 'Group Study 100', eid: 1 },
    { name: 'Group Study 100', eid: 2 },
  ];
  expect(findRoomBySlug(rooms, 'group-study-100').eid).toBe(1);
  expect(findRoomBySlug(rooms, 'group-study-100-2').eid).toBe(2);
  expect(findRoomBySlug(rooms, 'nope')).toBeNull();
  expect(findRoomBySlug(rooms, '')).toBeNull();
});

test('absoluteUrl joins origin and path without double slashes', () => {
  expect(absoluteUrl('https://example.com/', '/rooms/x')).toBe('https://example.com/rooms/x');
  expect(absoluteUrl('https://example.com', 'rooms/x')).toBe('https://example.com/rooms/x');
});

test('json-ld builders produce schema.org shapes', () => {
  const site = websiteJsonLd({ url: 'https://example.com' });
  expect(site['@type']).toBe('WebSite');
  expect(site.url).toBe('https://example.com');

  const crumbs = breadcrumbJsonLd({
    items: [
      { name: 'Home', url: 'https://example.com/' },
      { name: 'Rooms', url: 'https://example.com/rooms' },
    ],
  });
  expect(crumbs.itemListElement).toHaveLength(2);
  expect(crumbs.itemListElement[1].position).toBe(2);

  const faq = faqJsonLd({ faqs: [{ q: 'Can I book ahead?', a: 'Yes.' }] });
  expect(faq['@type']).toBe('FAQPage');
  expect(faq.mainEntity[0].acceptedAnswer.text).toBe('Yes.');

  const room = roomJsonLd({
    room: { name: 'Group Study 130S', grouping: 'Group Study Rooms', capacity: 6 },
    url: 'https://example.com/rooms/group-study-130s',
  });
  expect(room.maximumAttendeeCapacity).toBe(6);
  expect(room.containedInPlace['@type']).toBe('Library');
  expect(room.containedInPlace.containedInPlace.name).toBe('Northeastern University');
});

test('roomJsonLd omits capacity and area when absent', () => {
  const room = roomJsonLd({ room: { name: 'Room X' }, url: 'https://example.com/x' });
  expect(room.maximumAttendeeCapacity).toBeUndefined();
  expect(room.additionalProperty).toBeUndefined();
});

test('floorFromRoomName decodes the Snell floor from the room number', () => {
  expect(floorFromRoomName('Group Study 091')).toBe('Lower Level');
  expect(floorFromRoomName('Group Study 130K')).toBe('Floor 1');
  expect(floorFromRoomName('Graduate Group Study 320A')).toBe('Floor 3');
  expect(floorFromRoomName('Individual Study 424')).toBe('Floor 4');
  expect(floorFromRoomName('Individual Silent Study 490A')).toBe('Floor 4');
  expect(floorFromRoomName('No Number')).toBeNull();
});

test('areaDescription returns per-area copy and empty for unknown areas', () => {
  expect(areaDescription('Graduate Group Study Rooms')).toContain('third floor');
  expect(areaDescription('Individual Silent Study')).toContain('fourth floor');
  expect(areaDescription('Made Up Area')).toBe('');
});

test('roomStats summarizes the day', () => {
  const stats = roomStats([
    { start: '2026-12-07 09:00:00', end: '2026-12-07 10:30:00' },
    { start: '2026-12-07 14:00:00', end: '2026-12-07 16:00:00' },
  ]);
  expect(stats.blocks).toBe(2);
  expect(stats.freeMinutes).toBe(210);
  expect(stats.firstStart).toBe('2026-12-07 09:00:00');
  expect(stats.longestMinutes).toBe(120);
});

test('roomStats handles empty and malformed ranges', () => {
  expect(roomStats([])).toEqual({ blocks: 0, freeMinutes: 0, firstStart: null, longestMinutes: 0 });
  expect(roomStats(undefined)).toEqual({ blocks: 0, freeMinutes: 0, firstStart: null, longestMinutes: 0 });
  const weird = roomStats([{ start: '2026-12-07 09:00:00', end: '2026-12-07 08:00:00' }]);
  expect(weird.freeMinutes).toBe(0);
  expect(weird.blocks).toBe(1);
});

test('roomContext ranks a room against the library and its area', () => {
  const all = [
    { eid: 1, name: 'A', grouping: 'Individual Study', ranges: [{ start: '2026-12-07 09:00:00', end: '2026-12-07 12:00:00' }] },
    { eid: 2, name: 'B', grouping: 'Individual Study', ranges: [{ start: '2026-12-07 09:00:00', end: '2026-12-07 10:00:00' }] },
    { eid: 3, name: 'C', grouping: 'Group Study Rooms', ranges: [] },
  ];
  const ctx = roomContext(all, all[0]);
  expect(ctx.rank).toBe(1);
  expect(ctx.total).toBe(3);
  expect(ctx.areaRank).toBe(1);
  expect(ctx.areaTotal).toBe(2);
  expect(ctx.freeMinutes).toBe(180);
  expect(ctx.libraryMedianMinutes).toBe(60);
});

test('ordinal handles 1st/2nd/3rd/11th/12th/13th/21st', () => {
  expect(ordinal(1)).toBe('1st');
  expect(ordinal(2)).toBe('2nd');
  expect(ordinal(3)).toBe('3rd');
  expect(ordinal(11)).toBe('11th');
  expect(ordinal(12)).toBe('12th');
  expect(ordinal(13)).toBe('13th');
  expect(ordinal(21)).toBe('21st');
});

test('roomAlternatives prefers same area, then same floor, with open time only', () => {
  const rooms = [
    { eid: 1, name: 'Individual Study 421', grouping: 'Individual Study', ranges: [{ start: '2026-12-07 09:00:00', end: '2026-12-07 11:00:00' }] },
    { eid: 2, name: 'Individual Study 422', grouping: 'Individual Study', ranges: [{ start: '2026-12-07 13:00:00', end: '2026-12-07 14:00:00' }] },
    { eid: 3, name: 'Group Study 471', grouping: 'Group Study Rooms', ranges: [{ start: '2026-12-07 09:00:00', end: '2026-12-07 17:00:00' }] },
    { eid: 4, name: 'Group Study 091', grouping: 'Group Study Rooms', ranges: [] },
    { eid: 5, name: 'Individual Study 424', grouping: 'Individual Study', ranges: [] },
  ];
  // Room 424 has no open time; its alternatives must be rooms that do.
  // Same floor first (421/422/471 are on floor 4 like 424), then area peers
  // elsewhere; booked or cross-floor rooms are excluded.
  const alts = roomAlternatives(rooms, rooms[4]);
  expect(alts.map((a) => a.name)).toEqual([
    'Group Study 471',
    'Individual Study 421',
    'Individual Study 422',
  ]);
  expect(alts[0].freeMinutes).toBe(480); // Group Study 471: 8h, best on floor 4
  expect(alts[1].freeMinutes).toBe(120);
  expect(alts.find((a) => a.name === 'Group Study 091')).toBeUndefined();
});

test('roomPageBody includes rank context when provided', () => {
  const room = {
    name: 'Individual Study 421',
    grouping: 'Individual Study',
    ranges: [{ start: '2026-12-07 09:00:00', end: '2026-12-07 11:00:00' }],
  };
  const context = {
    rank: 3,
    total: 59,
    areaRank: 2,
    areaTotal: 17,
    libraryMedianMinutes: 90,
    areaMedianMinutes: 90,
    freeMinutes: 120,
  };
  const body = roomPageBody(room, context);
  expect(body).toContain('ranks 3rd of 59 bookable rooms');
  expect(body).toContain('2nd of 17 individual study');
  expect(body).toContain('median is 1.5 hours');
});

test('roomPageBody includes area, floor, and live-range facts', () => {
  const body = roomPageBody({
    name: 'Group Study 130K',
    grouping: 'Group Study Rooms',
    capacity: 6,
    ranges: [{ start: '2026-12-07 10:00:00', end: '2026-12-07 12:00:00' }],
  });
  expect(body).toContain('is on the 1st floor of Snell Library');
  expect(body).toContain('free for 2.0 hours across 1 separate block');
  expect(body).toContain('10:00:00 to 2026-12-07 12:00:00');
  expect(body).toContain('seats 6');
});
