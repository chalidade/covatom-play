#!/usr/bin/env node
/**
 * Renders the Covatom Play home page from games.json into dist/.
 * Static HTML (no framework, no client JS needed) so it loads instantly and is
 * fully indexable by search engines.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const SITE = 'https://play.covatom.com';

const games = JSON.parse(readFileSync(join(root, 'games.json'), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const card = (g) => `
      <li>
        <a class="card" href="./${esc(g.slug)}/" aria-label="Play ${esc(g.title)}">
          <span class="cover"><img src="./${esc(g.cover)}" alt="" width="1200" height="750" loading="lazy" decoding="async"></span>
          <span class="card-body">
            <span class="meta"><span class="genre">${esc(g.genre)}</span>${g.isNew ? '<span class="new">New</span>' : ''}</span>
            <span class="title">${esc(g.title)}</span>
            <span class="tagline">${esc(g.tagline)}</span>
            <span class="play">Play now
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </span>
          </span>
        </a>
      </li>`;

const featured = games[0];
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Covatom Play',
  itemListElement: games.map((g, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    item: { '@type': 'VideoGame', name: g.title, url: `${SITE}/${g.slug}/`, genre: g.genre, description: g.tagline, playMode: 'SinglePlayer', gamePlatform: 'Web browser' },
  })),
};

// AdSense publisher ID (public). Auto ads on the portal home page only; games use H5 Games Ads once approved.
const ADSENSE_CLIENT = 'ca-pub-1404269168282613';

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Covatom Play — free games in your browser</title>
  <meta name="description" content="Free, quick games that run in your browser on phone or desktop. No install, no sign-up.">
  <meta name="theme-color" content="#070b14">
  <meta name="color-scheme" content="dark">
  <link rel="canonical" href="${SITE}/">
  <link rel="icon" href="./favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Covatom Play">
  <meta property="og:title" content="Covatom Play — free games in your browser">
  <meta property="og:description" content="Free, quick games that run in your browser. No install, no sign-up.">
  <meta property="og:url" content="${SITE}/">
  <meta property="og:image" content="${SITE}/${esc(featured.cover)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="./styles.css">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <meta name="google-adsense-account" content="${ADSENSE_CLIENT}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>
</head>
<body>
  <header class="top">
    <div class="wrap">
    <a class="brand" href="./" aria-label="Covatom Play home">
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect x="3" y="3" width="12" height="12" rx="3" fill="#fbbf24"/><rect x="17" y="3" width="12" height="12" rx="3" fill="#22d3ee"/><rect x="3" y="17" width="12" height="12" rx="3" fill="#8b5cf6"/><rect x="17" y="17" width="12" height="12" rx="3" fill="#1e293b"/></svg>
      <span>covatom <b>play</b></span>
    </a>
    </div>
  </header>

  <main class="wrap">
    <section class="hero">
      <h1>Quick games, right in your browser.</h1>
      <p>No install and no sign-up. Works on your phone and your computer.</p>
    </section>

    <section aria-labelledby="games-title">
      <h2 id="games-title" class="section-title">All games <span class="count">${games.length}</span></h2>
      <ul class="grid" role="list">${games.map(card).join('')}
        <li class="soon" aria-label="More games coming soon">
          <span class="soon-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>
          <span class="soon-title">More games coming soon</span>
          <span class="soon-text">New titles are added here as they are released.</span>
        </li>
      </ul>
    </section>
  </main>

  <footer class="foot wrap">
    <span>© ${new Date().getFullYear()} Covatom</span>
    <nav class="foot-links"><a href="./terms/">Terms</a><a href="./refunds/">Refunds</a><a href="./privacy/">Privacy</a></nav>
  </footer>
</body>
</html>
`;

const notFound = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found — Covatom Play</title><link rel="stylesheet" href="/styles.css"></head>
<body><main class="wrap empty"><h1>Page not found</h1><p>This game or page doesn't exist.</p><a class="btn" href="/">Back to all games</a></main></body></html>
`;

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'public'), dist, { recursive: true });
writeFileSync(join(dist, 'index.html'), html);
writeFileSync(join(dist, '404.html'), notFound);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc></url>\n${[...games.map((g) => g.slug), 'terms', 'privacy', 'refunds']
    .map((slug) => `  <url><loc>${SITE}/${slug}/</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);
console.log(`Portal built with ${games.length} game(s) → dist/`);
