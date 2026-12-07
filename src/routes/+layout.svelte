<script>
  import '../app.css';
  import { dev } from '$app/environment';
  import { injectAnalytics } from '@vercel/analytics/sveltekit';
  import { redactAnalyticsEvent } from '$lib/analytics.js';

  // Vercel Web Analytics runs alongside Umami (loaded in app.html).
  // beforeSend strips watchlist tokens from URLs before they leave the browser.
  injectAnalytics({
    mode: dev ? 'development' : 'production',
    beforeSend: redactAnalyticsEvent
  });

  let { children } = $props();
</script>

<div class="page-content">
  {@render children()}
</div>

<footer>
  <div class="footer-inner">
    <span class="footer-brand">SnellView</span>
    <div class="footer-right">
      <a class="footer-link" href="/rooms">All study rooms</a>
      <a class="footer-link" href="/guides/how-to-book-a-study-room">Booking guide</a>
      <a class="footer-link" href="/watchlist">Your watchlist</a>
    </div>
  </div>
</footer>
