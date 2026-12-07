import { error } from '@sveltejs/kit';
import { loadForDate } from '$lib/server/availability.js';
import { todayStr } from '$lib/format.js';
import { findRoomBySlug, roomIndex, roomContext, roomAlternatives } from '$lib/seo.js';

// One page per bookable Snell Library room. The room's metadata is stable
// (LibCal room list is cached 1h server-side); today's free ranges are
// SSR'd so crawlers and users get the fresh facts immediately.
export async function load({ params }) {
  const date = todayStr();
  const { initial } = await loadForDate(date);
  const rooms = initial?.rooms ?? [];
  const room = findRoomBySlug(rooms, params.slug);
  if (!room) throw error(404, 'Study room not found');

  const slugs = roomIndex(rooms);
  const related = rooms
    .filter((r) => r.grouping === room.grouping && r.eid !== room.eid)
    .slice(0, 6)
    .map((r) => ({
      slug: [...slugs.entries()].find(([, rr]) => rr === r)?.[0] ?? '',
      name: r.name,
      grouping: r.grouping,
      capacity: r.capacity,
    }))
    .filter((r) => r.slug);

  return {
    date,
    room: {
      eid: room.eid,
      name: room.name,
      grouping: room.grouping,
      capacity: room.capacity,
      bookUrl: room.bookUrl,
    },
    ranges: room.ranges ?? [],
    related,
    context: roomContext(rooms, room),
    alternatives: roomAlternatives(rooms, room).map((alt) => ({
      ...alt,
      slug: [...slugs.entries()].find(([, rr]) => rr.name === alt.name)?.[0] ?? '',
    })).filter((alt) => alt.slug),
    generatedAt: initial?.generatedAt ?? null,
  };
}
