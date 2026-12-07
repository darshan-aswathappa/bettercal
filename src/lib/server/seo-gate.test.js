import { test, expect } from 'vitest';
import { gateQuestions, evaluateGate, GATE_THRESHOLDS } from './seo-gate.js';

const pages = [
  { slug: 'group-study-130s', title: 'Group Study 130S: Live Availability & Capacity 6 | SnellView', body: 'Seats 6.' },
  { slug: 'silent-study-424', title: 'Silent Study 424: Live Availability | SnellView', body: 'Seats 1.' },
];

const passAnswers = {
  'group-study-130s__specific_facts': { noul: 0.9 },
  'group-study-130s__satisfies_search': { noul: 0.9 },
  'group-study-130s__spam_risk': { noul: 0.1 },
  'group-study-130s__fact_density': { score: 2 },
  'silent-study-424__specific_facts': { noul: 0.95 },
  'silent-study-424__satisfies_search': { noul: 0.95 },
  'silent-study-424__spam_risk': { noul: 0.05 },
  'silent-study-424__fact_density': { score: 2 },
};

test('gateQuestions builds four typed questions per page, keyed by slug', () => {
  const qs = gateQuestions(pages);
  const keys = Object.keys(qs);
  expect(keys).toHaveLength(8);
  expect(keys).toContain('group-study-130s__specific_facts');
  expect(keys).toContain('silent-study-424__satisfies_search');
  expect(qs['group-study-130s__specific_facts'].type).toBe('noul');
  expect(qs['group-study-130s__fact_density'].type).toBe('score');
  // The searcher-intent question uses the room name parsed from the title.
  expect(qs['group-study-130s__satisfies_search'].instructions).toContain(
    '"Group Study 130S availability"'
  );
});

test('evaluateGate passes pages that clear every threshold', () => {
  const verdicts = evaluateGate(pages, passAnswers);
  expect(verdicts.every((v) => v.verdict === 'pass')).toBe(true);
  expect(verdicts[0].reasons).toEqual([]);
});

test('evaluateGate fails clear spam and sends grey bands to review', () => {
  const answers = {
    // Name-swapped filler: no room-specific facts, high spam.
    'group-study-130s__specific_facts': { noul: 0.2 },
    'group-study-130s__satisfies_search': { noul: 0.3 },
    'group-study-130s__spam_risk': { noul: 0.9 },
    'group-study-130s__fact_density': { score: 0 },
    // Genuinely undecided: ~0.5 on the nouls.
    'silent-study-424__specific_facts': { noul: 0.55 },
    'silent-study-424__satisfies_search': { noul: 0.6 },
    'silent-study-424__spam_risk': { noul: 0.5 },
    'silent-study-424__fact_density': { score: 1 },
  };
  const [fail, review] = evaluateGate(pages, answers);
  expect(fail.verdict).toBe('fail');
  expect(fail.reasons.join(' ')).toContain('spam_risk');
  expect(review.verdict).toBe('review');
});

test('evaluateGate flags missing answers as review, not pass', () => {
  const verdicts = evaluateGate(pages, {});
  expect(verdicts.every((v) => v.verdict === 'review')).toBe(true);
  expect(verdicts[0].reasons).toEqual(['missing answer']);
});

test('thresholds are overridable', () => {
  const answers = {
    ...passAnswers,
    'group-study-130s__spam_risk': { noul: 0.5 },
    'silent-study-424__spam_risk': { noul: 0.5 },
  };
  // Default spamMax 0.35 -> review; relaxed to 0.6 -> pass.
  const strict = evaluateGate(pages, answers);
  const relaxed = evaluateGate(pages, answers, { spamMax: 0.6 });
  expect(strict[0].verdict).toBe('review');
  expect(relaxed[0].verdict).toBe('pass');
  expect(GATE_THRESHOLDS.spamMax).toBe(0.35);
});
