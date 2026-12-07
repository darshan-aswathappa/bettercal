<script>
  import { page } from '$app/state';
  import { fmtTime, buildBookUrl } from '$lib/format.js';
  import {
    roomPageMeta,
    roomFaqs,
    roomJsonLd,
    breadcrumbJsonLd,
    faqJsonLd,
    areaDescription,
    floorFromRoomName,
    roomStats,
    ordinal,
  } from '$lib/seo.js';

  let { data } = $props();

  const meta = $derived(roomPageMeta(data.room));
  const faqs = $derived(roomFaqs({ ...data.room, ranges: data.ranges }));
  const canonical = $derived(`${page.url.origin}/rooms/${page.params.slug}`);
  const bookUrl = $derived(buildBookUrl(data.room.bookUrl, data.date));
  const floor = $derived(floorFromRoomName(data.room.name));
  const area = $derived(areaDescription(data.room.grouping));
  const stats = $derived(roomStats(data.ranges));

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
      {#if floor}{floor} · {/if}{data.room.grouping ? `${data.room.grouping} · ` : ''}Northeastern
      Snell Library{#if data.room.capacity} · Seats {data.room.capacity}{/if}
    </p>
    {#if area}
      <p class="room-page-area">{area}</p>
    {/if}
    <a class="room-page-book" href={bookUrl} target="_blank" rel="noopener">
      Book {data.room.name} on LibCal →
    </a>
  </header>

  {#if stats.blocks > 0}
    <section class="room-page-section">
      <h2>Today at a glance</h2>
      <ul class="room-page-stats">
        <li><strong>{(stats.freeMinutes / 60).toFixed(1)}h</strong> free today</li>
        <li><strong>{stats.blocks}</strong> open blocks</li>
        <li>first open <strong>{fmtTime(stats.firstStart)}</strong></li>
        <li>longest block <strong>{stats.longestMinutes} min</strong></li>
      </ul>
      {#if data.context && data.context.total > 1 && data.context.rank > 0}
        <p class="room-page-updated">
          That ranks {ordinal(data.context.rank)} of {data.context.total} bookable rooms by open time today{#if data.context.areaTotal > 1 && data.context.areaRank > 0}
            ({ordinal(data.context.areaRank)} of {data.context.areaTotal} {data.room.grouping?.toLowerCase()}){/if}
          — the library-wide median is {(data.context.libraryMedianMinutes / 60).toFixed(1)}h.
        </p>
      {/if}
    </section>
  {/if}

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

  {#if data.alternatives.length}
    <section class="room-page-section">
      <h2>If {data.room.name} is taken</h2>
      <ul class="room-page-related">
        {#each data.alternatives as alt (alt.slug)}
          <li>
            <a href={`/rooms/${alt.slug}`}>
              {alt.name}
              <span class="room-page-alt-meta">
                {(alt.freeMinutes / 60).toFixed(1)}h free today, first open {fmtTime(alt.firstStart)}
              </span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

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
