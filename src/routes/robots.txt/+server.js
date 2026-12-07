// robots.txt as an endpoint so the Sitemap line always carries the real
// request origin (no hardcoded domain to drift out of date).
export const GET = ({ url }) =>
  new Response(
    `User-agent: *
Allow: /

# Filter/query variants are canonicalized in-page; keep crawlers on clean URLs.
Disallow: /*?*tab=
Disallow: /*?*from=
Disallow: /*?*to=
Disallow: /*?*style=
Disallow: /*?*capacity=
Disallow: /*?*sort=

Sitemap: ${url.origin}/sitemap.xml
`,
    {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'public, max-age=86400',
      },
    }
  );
