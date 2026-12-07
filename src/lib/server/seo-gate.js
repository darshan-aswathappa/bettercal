// Jev-powered SEO quality gate. Before any programmatic room page ships (or
// on a schedule), every page is audited with TypeSafe Jev via a batched
// System One request: one set of typed questions per page, all evaluated in
// parallel against the same state in a single call.
//
// The gate exists to keep the programmatic surface out of Google's
// "scaled content abuse" bucket: a page only passes if it states facts the
// other pages don't, carries concrete detail, and isn't name-swapped filler.
//
// Pure functions here; the network call lives in scripts/seo-gate.js so
// tests and CI can run the logic without an API key.

import { noul, score } from '@typesafe-ai/sdk';

export const GATE_THRESHOLDS = {
  // A noul answer carries no confidence: 0.5 means genuine uncertainty.
  uniqueMin: 0.7, // below this, the page adds nothing new -> review/fail
  spamMax: 0.35, // above this, likely name-swapped filler
  factDensityMin: 1, // 0 = boilerplate, 1 = names rooms, 2 = rooms+numbers
};

/**
 * @typedef {{ slug: string, title: string, body: string }} GatePage
 */

/**
 * Jev question map: three typed questions per page, keyed `${slug}__<kind>`
 * so one System One call audits the whole batch in parallel.
 *
 * @param {GatePage[]} pages
 */
export function gateQuestions(pages) {
  const qs = {};
  for (const p of pages) {
    qs[`${p.slug}__unique`] = noul(
      `Does the page "${p.title}" (slug ${p.slug}) state information the other pages in this batch do not already state?`
    );
    qs[`${p.slug}__fact_density`] = score(
      `How much concrete, verifiable detail does the page for ${p.slug} state?`,
      [
        'Only adjectives and boilerplate',
        'Names rooms but no numbers',
        'Names rooms, floors, capacities, or times',
      ]
    );
    qs[`${p.slug}__spam_risk`] = noul(
      `Is the page for ${p.slug} templated filler with only the room name swapped in?`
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
    const unique = answers[`${p.slug}__unique`]?.noul;
    const spam = answers[`${p.slug}__spam_risk`]?.noul;
    const density = answers[`${p.slug}__fact_density`]?.score;
    const reasons = [];

    if (unique == null || spam == null || density == null) {
      return { slug: p.slug, verdict: 'review', reasons: ['missing answer'] };
    }

    const uniqueOk = unique >= t.uniqueMin;
    const spamOk = spam <= t.spamMax;
    const densityOk = density >= t.factDensityMin;

    if (!uniqueOk) reasons.push(`unique ${unique.toFixed(2)} < ${t.uniqueMin}`);
    if (!spamOk) reasons.push(`spam_risk ${spam.toFixed(2)} > ${t.spamMax}`);
    if (!densityOk) reasons.push(`fact_density ${density} < ${t.factDensityMin}`);

    // "Review" is the genuinely-undecided band, not a pass with doubts.
    const uniqueGray = unique >= 0.5;
    const spamGray = spam <= 0.5;
    const verdict = uniqueOk && spamOk && densityOk ? 'pass' : uniqueGray && spamGray ? 'review' : 'fail';
    return { slug: p.slug, verdict, reasons };
  });
}
