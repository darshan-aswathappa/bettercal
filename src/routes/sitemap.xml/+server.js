import { fetchRooms } from '$lib/server/libcal.js';
import { roomIndex } from '$lib/seo.js';

// Dynamic sitemap: static routes + one URL per bookable Snell Library room.
// The room list is cached in-module for an hour so crawler hits don't hammer
// LibCal. lastmod is today's date: room availability genuinely changes daily,
// and the room pages SSR fresh data on every request.
export const GET = async ({ url }) => {
  const origin = url.origin;
  let rooms = [];
  try {
    rooms = await cachedRooms();
  } catch (err) {
    console.error('[snellview] sitemap room list failed:', err);
  }

  const today = new Date().toISOString().slice(0, 10);
  const statics = ['/', '/rooms', '/guides/how-to-book-a-study-room', '/watchlist'];
  const urls = [
    ...statics.map(
      (path) => `  <url><loc>${origin}${path}</loc><lastmod>${today}</lastmod>${
        path === '/' ? '<changefreq>hourly</changefreq><priority>1.0</priority>' : ''
      }</url>`
    ),
    ...[...roomIndex(rooms).keys()].map(
      (slug) =>
        `  <url><loc>${origin}/rooms/${slug}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.7</priority></url>`
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
};

const CACHE_TTL_MS = 60 * 60 * 1000;
let cache = { at: 0, rooms: [] };

async function cachedRooms() {
  if (Date.now() - cache.at < CACHE_TTL_MS && cache.rooms.length) return cache.rooms;
  const rooms = await fetchRooms();
  cache = { at: Date.now(), rooms };
  return rooms;
}
