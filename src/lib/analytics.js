// Query params that carry watchlist credentials (see the cancel link built in
// supabase/functions/_shared/email.js). They must never reach a third-party
// analytics provider. Keep in sync with the Umami hook in src/app.html.
export const SENSITIVE_PARAMS = Object.freeze(['token', 'wid']);

const PLACEHOLDER_ORIGIN = 'http://placeholder.invalid';

/**
 * Remove sensitive query params from an absolute or root-relative URL.
 * @param {string} url
 * @returns {string}
 */
export function redactUrl(url) {
  if (!url) return url;
  let parsed;
  try {
    parsed = new URL(url, PLACEHOLDER_ORIGIN);
  } catch {
    return url;
  }
  if (!SENSITIVE_PARAMS.some((p) => parsed.searchParams.has(p))) return url;

  const params = new URLSearchParams(parsed.search);
  SENSITIVE_PARAMS.forEach((p) => params.delete(p));
  const search = params.toString();
  const path = `${parsed.pathname}${search ? `?${search}` : ''}${parsed.hash}`;
  return parsed.origin === PLACEHOLDER_ORIGIN ? path : `${parsed.origin}${path}`;
}

/**
 * Vercel Analytics `beforeSend` hook: returns a copy of the event with a redacted url.
 * @template {{ url: string }} T
 * @param {T} event
 * @returns {T}
 */
export function redactAnalyticsEvent(event) {
  return { ...event, url: redactUrl(event.url) };
}
