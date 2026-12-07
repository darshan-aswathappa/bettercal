// Daily Vercel-cron SEO gate: re-audits every room page with Jev so content
// drift is caught automatically (see vercel.json). Returns the report as
// JSON; emails it via Resend when pages fail and RESEND_API_KEY is set.
//
// Env (Vercel project settings):
//   OPENROUTER_API_KEY  Jev via OpenRouter (or TYPESAFE_API_KEY direct)
//   CRON_SECRET         if set, required (Vercel sends it as a Bearer token)
//   RESEND_API_KEY      optional — enables the failure email
//   ALERT_EMAIL         where to send it (defaults to FROM_EMAIL)
//   FROM_EMAIL          Resend-verified sender (default onboarding@resend.dev)
import { json } from '@sveltejs/kit';
import { TypeSafeClient } from '@typesafe-ai/sdk';
import { env } from '$env/dynamic/private';
import { fetchRooms, fetchGrid } from '$lib/server/libcal.js';
import { nextDay } from '$lib/server/availability.js';
import { todayStr } from '$lib/format.js';
import { buildGatePages, gateQuestions, evaluateGate } from '$lib/server/seo-gate.js';

// Jev audit + two LibCal fetches comfortably fit, but Vercel Hobby caps
// functions at 60s — make the ceiling explicit.
export const config = { maxDuration: 60 };

export async function GET({ request, url }) {
  if (env.CRON_SECRET) {
    const auth = request.headers.get('authorization');
    const key = url.searchParams.get('key');
    if (auth !== `Bearer ${env.CRON_SECRET}` && key !== env.CRON_SECRET) {
      return json({ ok: false, error: 'unauthorized' }, { status: 401 });
    }
  }

  const apiKey = env.OPENROUTER_API_KEY || env.TYPESAFE_API_KEY;
  if (!apiKey) {
    return json({ ok: false, error: 'missing OPENROUTER_API_KEY or TYPESAFE_API_KEY' }, { status: 500 });
  }

  const date = todayStr();
  const run = await audit(date, apiKey);
  const failed = run.verdicts.filter((v) => v.verdict === 'fail');
  const reviewed = run.verdicts.filter((v) => v.verdict === 'review');
  const report = {
    ok: true,
    date,
    pass: run.verdicts.length - failed.length - reviewed.length,
    review: reviewed.length,
    fail: failed.length,
    failed: failed.map((v) => ({ slug: v.slug, reasons: v.reasons })),
  };

  if (failed.length > 0 && env.RESEND_API_KEY) {
    try {
      report.emailed = await emailFailure(report, url.origin);
    } catch (err) {
      console.error('[snellview] gate email failed:', err);
      report.emailed = false;
    }
  }

  return json(report, { headers: { 'cache-control': 'no-store' } });
}

async function audit(date, apiKey) {
  const [rooms, slots] = await Promise.all([fetchRooms(), fetchGrid(date, nextDay(date))]);
  const pages = buildGatePages(rooms, slots, date);
  const client = new TypeSafeClient({
    apiKey,
    baseURL: env.OPENROUTER_API_KEY ? 'https://openrouter.ai/api' : undefined,
  });
  const { answers } = await client.systemOne({
    state: { pages },
    questions: gateQuestions(pages),
  });
  return { verdicts: evaluateGate(pages, answers) };
}

async function emailFailure(report, origin) {
  const to = env.ALERT_EMAIL || env.FROM_EMAIL || 'onboarding@resend.dev';
  const from = env.FROM_EMAIL || 'onboarding@resend.dev';
  const lines = [
    `${report.fail} room page(s) failed the SEO gate on ${report.date} (${report.review} in review).`,
    '',
    'Failed pages (verdict reasons in parentheses):',
    ...report.failed.map((f) => `- /rooms/${f.slug} (${f.reasons.join('; ')})`),
    '',
    `Re-run locally: npm run seo:gate`,
    `Room pages: ${origin}/rooms`,
  ];
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to,
      subject: `[SnellView SEO gate] ${report.fail} page(s) failing on ${report.date}`,
      text: lines.join('\n'),
    }),
  });
  return res.ok;
}
