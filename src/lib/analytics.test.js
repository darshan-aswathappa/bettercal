import { describe, it, expect } from 'vitest';
import { redactUrl, redactAnalyticsEvent } from './analytics.js';

describe('redactUrl', () => {
  it('strips the manage token and watchlist id from cancel links', () => {
    const out = redactUrl('https://snellview.app/watchlist/cancel?wid=abc&token=secret');
    expect(out).toBe('https://snellview.app/watchlist/cancel');
  });

  it('keeps non-sensitive params', () => {
    const out = redactUrl('https://snellview.app/?date=2026-12-07&tab=rooms&token=x');
    expect(out).toBe('https://snellview.app/?date=2026-12-07&tab=rooms');
  });

  it('leaves URLs without sensitive params unchanged', () => {
    const url = 'https://snellview.app/rooms?date=2026-12-07';
    expect(redactUrl(url)).toBe(url);
  });

  it('handles relative paths', () => {
    expect(redactUrl('/watchlist/cancel?wid=1&token=2')).toBe('/watchlist/cancel');
  });

  it('returns the input untouched when it cannot be parsed', () => {
    expect(redactUrl('')).toBe('');
  });
});

describe('redactAnalyticsEvent', () => {
  it('returns a new event with a redacted url and does not mutate the input', () => {
    const event = { type: 'pageview', url: 'https://x.dev/watchlist/cancel?token=t' };
    const out = redactAnalyticsEvent(event);
    expect(out).toEqual({ type: 'pageview', url: 'https://x.dev/watchlist/cancel' });
    expect(event.url).toContain('token=t');
  });
});
