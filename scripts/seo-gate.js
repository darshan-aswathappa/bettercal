#!/usr/bin/env node
// SEO gate CLI: audits every programmatic room page with TypeSafe Jev
// (System One) before it ships, using the shared content builders so what is
// checked is exactly what the room route renders.
//
//   node scripts/seo-gate.js            # live run (needs a Jev API key)
//   node scripts/seo-gate.js --dry-run  # print the page set, no API call
//
// Credentials: OPENROUTER_API_KEY (Jev via OpenRouter) or TYPESAFE_API_KEY
// (direct). Override the endpoint with JEV_BASE_URL.
// Exit code 1 if any page fails or errors; 'review' verdicts exit 0 but
// print the queue.

import { TypeSafeClient } from '@typesafe-ai/sdk';
import { fetchRooms, fetchGrid } from '../src/lib/server/libcal.js';
import { freeRangesByRoom, rangesForDate } from '../src/lib/slots.js';
import { nextDay } from '../src/lib/server/availability.js';
import { roomIndex, roomContext, roomAlternatives, roomPageMeta, roomPageBody } from '../src/lib/seo.js';
import { gateQuestions, evaluateGate } from '../src/lib/server/seo-gate.js';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');

const apiKey = process.env.OPENROUTER_API_KEY || process.env.TYPESAFE_API_KEY;
if (!dryRun && !apiKey) {
  console.error('Missing API key: set OPENROUTER_API_KEY (Jev via OpenRouter) or TYPESAFE_API_KEY.');
  process.exit(2);
}

// Build the exact page set the routes serve: room metadata plus today's live
// free ranges, so the gate audits what actually renders.
const today = new Date().toISOString().slice(0, 10);
const [rooms, slots] = await Promise.all([
  fetchRooms(),
  fetchGrid(today, nextDay(today)),
]);
const rangesByRoom = freeRangesByRoom(slots);
const withRanges = rooms.map((room) => ({
  ...room,
  ranges: rangesForDate(rangesByRoom.get(room.eid) ?? [], today),
}));
const pages = [...roomIndex(withRanges).entries()].map(([slug, room]) => {
  const context = roomContext(withRanges, room);
  const alternatives = roomAlternatives(withRanges, room);
  return {
    slug,
    title: roomPageMeta(room).title,
    body: roomPageBody(room, context, alternatives),
  };
});

console.log(`Auditing ${pages.length} room pages…`);

if (dryRun) {
  for (const p of pages) {
    console.log(`\n--- ${p.slug} ---\n${p.title}\n${p.body.slice(0, 400)}…`);
  }
  process.exit(0);
}

const client = new TypeSafeClient({
  apiKey,
  baseURL: process.env.JEV_BASE_URL || (process.env.OPENROUTER_API_KEY ? 'https://openrouter.ai/api' : undefined),
});

const questions = gateQuestions(pages);
const { answers } = await client.systemOne({ state: { pages }, questions });

const verdicts = evaluateGate(pages, answers);
const tally = { pass: 0, review: 0, fail: 0 };
for (const v of verdicts) {
  tally[v.verdict]++;
  const mark = v.verdict === 'pass' ? '✓' : v.verdict === 'review' ? '?' : '✗';
  console.log(`${mark} ${v.slug} [${v.verdict}]${v.reasons.length ? ` — ${v.reasons.join('; ')}` : ''}`);
}
console.log(`\n${tally.pass} pass, ${tally.review} review, ${tally.fail} fail`);

if (tally.fail > 0) process.exit(1);
