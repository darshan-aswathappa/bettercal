// Jev-powered SEO quality gate. Before any programmatic room page ships (or
// on a schedule), every page is audited with TypeSafe Jev via a batched
// System One request: one set of typed questions per page, all evaluated in
// parallel against the same state in a single call.
//
// The gate exists to keep the programmatic surface out of Google's
// "scaled content abuse" bucket: a page only passes if it states facts the
// other pages don't, carries concrete detail, and isn't name-swapped filler.
//
// Pure functions here; callers (scripts/seo-gate.js CLI, the
// /api/cron/seo-gate route) supply the network.

import { noul, score } from "@typesafe-ai/sdk";
import { freeRangesByRoom, rangesForDate } from "../slots.js";
import {
  roomIndex,
  roomPageMeta,
  roomPageBody,
  roomContext,
  roomAlternatives,
} from "../seo.js";

export const GATE_THRESHOLDS = {
  // A noul answer carries no confidence: 0.5 means genuine uncertainty.
  specificMin: 0.7, // below this, the page states nothing room-specific
  satisfiesMin: 0.7, // below this, a "{room} availability" searcher is left wanting
  spamMax: 0.35, // above this, likely name-swapped filler
  factDensityMin: 1, // 0 = boilerplate, 1 = names rooms, 2 = rooms+numbers
};

/**
 * @typedef {{ slug: string, title: string, body: string }} GatePage
 */

/**
 * Jev question map: typed questions per page, keyed `${slug}__<kind>` so one
 * System One call audits the whole batch in parallel.
 *
 * Calibrated to what Google's scaled-content-abuse policy actually tests: not
 * cross-page novelty (a per-room page legitimately resembles its siblings)
 * but whether each page serves the searcher looking for that room, states
 * room-specific facts, and isn't name-swapped filler.
 *
 * @param {GatePage[]} pages
 */
export function gateQuestions(pages) {
  const qs = {};
  for (const p of pages) {
    const roomName = p.title.split(":")[0];
    qs[`${p.slug}__specific_facts`] = noul(
      `Does the page for ${p.slug} state facts specific to that room - its floor, area, capacity, and today's free time blocks - rather than only generic library text?`,
    );
    qs[`${p.slug}__satisfies_search`] = noul(
      `Would this page satisfy a Northeastern student who searched "${roomName} availability" or "${roomName} capacity"?`,
    );
    qs[`${p.slug}__fact_density`] = score(
      `How much concrete, verifiable detail does the page for ${p.slug} state?`,
      [
        "Only adjectives and boilerplate",
        "Names rooms but no numbers",
        "Names rooms, floors, capacities, or times",
      ],
    );
    qs[`${p.slug}__spam_risk`] = noul(
      `Is the page for ${p.slug} templated filler with only the room name swapped in?`,
    );
  }
  return qs;
}

/**
 * Turn Jev's answers into a per-page verdict: 'pass' (ship), 'review'
 * (undecided band, queue for a human), or 'fail' (do not ship).
 *
 * @param {GatePage[]} pages
 * @param {Record<string, any>} answers Answer map keyed `${slug}__<kind>`
 * @param {Partial<typeof GATE_THRESHOLDS>} [thresholds]
 * @returns {Array<{ slug: string, verdict: 'pass' | 'review' | 'fail', reasons: string[] }>}
 */
export function evaluateGate(pages, answers, thresholds = {}) {
  const t = { ...GATE_THRESHOLDS, ...thresholds };
  return pages.map((p) => {
    const specific = answers[`${p.slug}__specific_facts`]?.noul;
    const satisfies = answers[`${p.slug}__satisfies_search`]?.noul;
    const spam = answers[`${p.slug}__spam_risk`]?.noul;
    const density = answers[`${p.slug}__fact_density`]?.score;
    const reasons = [];

    if (
      specific == null ||
      satisfies == null ||
      spam == null ||
      density == null
    ) {
      return { slug: p.slug, verdict: "review", reasons: ["missing answer"] };
    }

    const specificOk = specific >= t.specificMin;
    const satisfiesOk = satisfies >= t.satisfiesMin;
    const spamOk = spam <= t.spamMax;
    const densityOk = density >= t.factDensityMin;

    if (!specificOk)
      reasons.push(`specific_facts ${specific.toFixed(2)} < ${t.specificMin}`);
    if (!satisfiesOk)
      reasons.push(
        `satisfies_search ${satisfies.toFixed(2)} < ${t.satisfiesMin}`,
      );
    if (!spamOk) reasons.push(`spam_risk ${spam.toFixed(2)} > ${t.spamMax}`);
    if (!densityOk)
      reasons.push(`fact_density ${density} < ${t.factDensityMin}`);

    // "Review" is the genuinely-undecided band, not a pass with doubts.
    const grey = specific >= 0.5 && satisfies >= 0.5 && spam <= 0.5;
    const verdict =
      specificOk && satisfiesOk && spamOk && densityOk
        ? "pass"
        : grey
          ? "review"
          : "fail";
    return { slug: p.slug, verdict, reasons };
  });
}

/**
 * Build the exact page set the room routes serve, from LibCal room metadata
 * plus the day's availability grid: the audited body must match what
 * renders, or the gate is checking a fiction.
 *
 * @param {Array<object>} rooms LibCal room metadata (eid, name, grouping, capacity)
 * @param {Array<object>} slots LibCal availability grid slots for the date
 * @param {string} date YYYY-MM-DD the grid was fetched for
 * @returns {GatePage[]}
 */
export function buildGatePages(rooms, slots, date) {
  const rangesByRoom = freeRangesByRoom(slots);
  const withRanges = rooms.map((room) => ({
    ...room,
    ranges: rangesForDate(rangesByRoom.get(room.eid) ?? [], date),
  }));
  return [...roomIndex(withRanges).entries()].map(([slug, room]) => ({
    slug,
    title: roomPageMeta(room).title,
    body: roomPageBody(
      room,
      roomContext(withRanges, room),
      roomAlternatives(withRanges, room),
    ),
  }));
}
