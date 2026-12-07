<script>
  import { page } from '$app/state';
  import { breadcrumbJsonLd } from '$lib/seo.js';

  let { data } = $props();

  const groups = $derived.by(() => {
    const map = new Map();
    for (const room of data.entries) {
      const key = room.grouping || 'Snell Library';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(room);
    }
    return [...map.entries()].map(([name, rooms]) => ({ name, rooms }));
  });

  const title = 'All Snell Library Study Rooms: Capacity & Live Availability | SnellView';
  const description =
    'Every bookable study room in Northeastern Snell Library — group study, silent study, and CoLab rooms with capacities. Check live availability and book in one tap.';
  const canonical = `${page.url.origin}/rooms`;

  const crumbs = breadcrumbJsonLd({
    items: [
      { name: 'Home', url: `${page.url.origin}/` },
      { name: 'All study rooms', url: canonical },
    ],
  });
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  {@html `<script type="application/ld+json">${JSON.stringify(crumbs)}</script>`}
</svelte:head>

<main class="room-directory">
  <header class="room-directory-head">
    <h1>All Snell Library study rooms</h1>
    <p class="room-directory-sub">
      Every bookable room at Northeastern's Snell Library with its capacity, area, and a live
      availability page. Rooms are booked through Northeastern LibCal; SnellView shows you which are
      free first.
    </p>
  </header>

  {#each groups as group (group.name)}
    <section class="room-directory-group">
      <h2>{group.name}</h2>
      <ul class="room-directory-list">
        {#each group.rooms as room (room.slug)}
          <li>
            <a class="room-directory-link" href={`/rooms/${room.slug}`}>
              <span class="room-directory-name">{room.name}</span>
              {#if room.capacity}
                <span class="room-directory-cap">Seats {room.capacity}</span>
              {/if}
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/each}

  <p class="room-directory-back">
    <a href="/">← Back to live availability</a>
  </p>
</main>
