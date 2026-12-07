<script>
  import { page } from '$app/state';
  import { faqJsonLd } from '$lib/seo.js';

  const title = 'How to Book a Study Room at Snell Library (Northeastern) | SnellView';
  const description =
    'Step-by-step guide to booking a study room in Northeastern Snell Library via LibCal: booking rules, capacities, where the group and silent study rooms are, and how to find a free room fast.';
  const canonical = `${page.url.origin}/guides/how-to-book-a-study-room`;

  const faqs = [
    {
      q: 'How far in advance can I book a Snell Library study room?',
      a: 'Study rooms in Snell Library can be booked up to 1 week in advance through Northeastern LibCal.',
    },
    {
      q: 'How long can a study room reservation be?',
      a: 'Reservations are a minimum of 30 minutes and a maximum of 3 hours, with no more than 3 hours of bookings per day and 3 reservations per week per student.',
    },
    {
      q: 'Where are the group study rooms in Snell Library?',
      a: 'Group study rooms and CoLabs are on the lower level and the first, second, and fourth floors. Individual study rooms are on the second and fourth floors, silent individual rooms on the fourth floor, and the third-floor group rooms are reserved for graduate and doctoral students.',
    },
    {
      q: 'Do I need to sign in to book a room?',
      a: 'Yes — LibCal asks you to authenticate with your Northeastern credentials during booking. You receive an email confirmation once the reservation is submitted.',
    },
  ];

  const jsonLd = JSON.stringify(faqJsonLd({ faqs }));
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
  {@html `<script type="application/ld+json">${jsonLd}</script>`}
</svelte:head>

<main class="guide-page">
  <h1>How to book a study room at Snell Library</h1>
  <p class="guide-sub">
    Northeastern's Snell Library study rooms are booked through LibCal. Here's the whole process,
    the rules that trip people up, and how to skip the calendar-digging entirely.
  </p>

  <h2>Booking a room, step by step</h2>
  <ol>
    <li>
      Find a room that's actually free — check
      <a href="/">SnellView's live availability board</a> or the
      <a href="/rooms">full room directory</a> first, so you don't hunt through LibCal calendars.
    </li>
    <li>Open the room's LibCal booking page (every Book button on SnellView links straight to it).</li>
    <li>Pick your start time and end time — 30 minutes minimum, 3 hours maximum.</li>
    <li>Sign in with your Northeastern credentials.</li>
    <li>Accept the terms, give the booking a title, and submit. You'll get an email confirmation.</li>
  </ol>

  <h2>The rules, in one list</h2>
  <ul>
    <li>Book up to 1 week in advance.</li>
    <li>30 minutes minimum, 3 hours maximum per booking.</li>
    <li>At most 3 hours of bookings per day.</li>
    <li>At most 3 reservations per week.</li>
    <li>Arrive within 15 minutes of your start time, or the room can be released to others.</li>
  </ul>

  <h2>Where the rooms are</h2>
  <p>
    Group study rooms and CoLabs are on the lower level and the first, second, and fourth floors.
    Individual study rooms are on the second and fourth floors, silent individual rooms on the
    fourth floor, and third-floor group rooms are reserved for graduate and doctoral students.
    Every room in the building is listed with its capacity in the
    <a href="/rooms">room directory</a>.
  </p>

  <h2>SnellView vs the LibCal calendar</h2>
  <p>
    LibCal's calendar shows one room at a time; if you want "any quiet room for the next two
    hours," you're opening tabs and squinting at grids. SnellView shows every room's free blocks
    on one page, lets you filter by capacity and style, and can
    <a href="/watchlist">email you when a window opens up</a>. The booking itself still happens on
    LibCal — SnellView just gets you to the right room faster.
  </p>
</main>
