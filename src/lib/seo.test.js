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
