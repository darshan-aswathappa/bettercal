import { loadForDate } from '$lib/server/availability.js';
import { todayStr } from '$lib/format.js';
import { roomIndex } from '$lib/seo.js';

// All bookable Snell Library rooms with today's availability, grouped by
// area. SSR'd so crawlers get the full internal-linked list without JS.
export async function load() {
  const date = todayStr();
  const { initial, error } = await loadForDate(date);
  const rooms = initial?.rooms ?? [];
  const entries = [...roomIndex(rooms).entries()].map(([slug, room]) => ({
    slug,
    name: room.name,
    grouping: room.grouping,
    capacity: room.capacity,
  }));
  return { date, error, entries, generatedAt: initial?.generatedAt ?? null };
}
