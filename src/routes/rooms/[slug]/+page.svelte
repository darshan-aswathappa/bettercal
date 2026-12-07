<script>
  import { page } from '$app/state';
  import { fmtTime, buildBookUrl } from '$lib/format.js';
  import {
    roomPageMeta,
    roomFaqs,
    roomJsonLd,
    breadcrumbJsonLd,
    faqJsonLd,
  } from '$lib/seo.js';

  let { data } = $props();

  const meta = $derived(roomPageMeta(data.room));
  const faqs = $derived(roomFaqs(data.room));
  const canonical = $derived(`${page.url.origin}/rooms/${page.params.slug}`);
  const bookUrl = $derived(buildBookUrl(data.room.bookUrl, data.date));

  const jsonLd = $derived(
    [
      roomJsonLd({ room: data.room, url: canonical }),
      breadcrumbJsonLd({
        items: [
          { name: 'Home', url: `${page.url.origin}/` },
          { name: 'All study rooms', url: `${page.url.origin}/rooms` },
          { name: data.room.name, url: canonical },
        ],
      }),
      faqJsonLd({ faqs }),
    ].map((doc) => JSON.stringify(doc))
  );
</script>

<svelte:head>
  <title>{meta.title}</title>
  <meta name="description" content={meta.description} />
  <link rel="canonical" href={canonical} />
  <meta property="og:title" content={meta.title} />
  <meta property="og:description" content={meta.description} />
  <meta property="og:url" content={canonical} />
  <meta name="twitter:title" content={meta.title} />
  <meta name="twitter:description" content={meta.description} />
  {#each jsonLd as doc}
    {@html `<script type="application/ld+json">${doc}</script>`}
  {/each}
</svelte:head>

<main class="room-page">
  <nav class="room-page-crumbs" aria-label="Breadcrumb">
    <a href="/">Live availability</a> ·
    <a href="/rooms">All study rooms</a>
  </nav>

  <header class="room-page-head">
    <h1>{data.room.name}</h1>
    <p class="room-page-sub">
      {data.room.grouping ? `${data.room.grouping} · ` : ''}Northeastern Snell Library
      {#if data.room.capacity} · Seats {data.room.capacity}{/if}
    </p>
    <a class="room-page-book" href={bookUrl} target="_blank" rel="noopener">
      Book {data.room.name} on LibCal →
    </a>
  </header>

  <section class="room-page-section">
    <h2>Free today{data.ranges.length ? '' : ' — no open slots listed yet'}</h2>
    {#if data.ranges.length}
      <ul class="room-page-ranges">
        {#each data.ranges as r (r.start)}
          <li>
            <a href={buildBookUrl(data.room.bookUrl, r.start)} target="_blank" rel="noopener">
              {fmtTime(r.start)} – {fmtTime(r.end)}
            </a>
          </li>
        {/each}
      </ul>
      <p class="room-page-updated">
        Live data, updated {new Date(data.generatedAt).toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        })}. Check <a href="/">today's full availability board</a> for every room at once.
      </p>
    {:else}
      <p class="room-page-updated">
        No free blocks right now — availability refreshes throughout the day. Watch the
        <a href="/">live board</a> or set an alert from the homepage.
      </p>
    {/if}
  </section>

  <section class="room-page-section">
    <h2>How to book {data.room.name}</h2>
    <ol class="room-page-steps">
      <li>Pick a free time block above (it opens the Northeastern LibCal booking page pre-filled).</li>
      <li>Sign in with your Northeastern credentials.</li>
      <li>Confirm the time, give the booking a title, and submit — you'll get an email confirmation.</li>
    </ol>
    <p class="room-page-updated">
      Rules: book up to 1 week ahead, 30 minutes to 3 hours per booking, at most 3 hours a day and
      3 reservations a week. Arrive within 15 minutes or the room is released.
    </p>
  </section>

  {#if data.related.length}
    <section class="room-page-section">
      <h2>Nearby rooms in {data.room.grouping}</h2>
      <ul class="room-page-related">
        {#each data.related as r (r.slug)}
          <li><a href={`/rooms/${r.slug}`}>{r.name}</a></li>
        {/each}
      </ul>
    </section>
  {/if}

  <section class="room-page-faq">
    <h2>FAQ</h2>
    {#each faqs as faq (faq.q)}
      <div class="room-page-faq-item">
        <h3>{faq.q}</h3>
        <p>{faq.a}</p>
      </div>
    {/each}
  </section>
</main>
