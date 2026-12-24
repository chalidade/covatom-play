// Pages and lists: network first. Models, textures and hashed files: cache first (their URL changes when they do).
const CACHE = 'kabur-bang-v1', HEAVY = /\/(m|a|t|assets)\//;
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.add('./'))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('kabur-bang-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin || e.request.headers.has('range')) return;
  const net = () => fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(async (x) => { await x.put(e.request, c); if (u.search && HEAVY.test(u.pathname)) for (const k of await x.keys()) if (k.url !== e.request.url && new URL(k.url).pathname === u.pathname) await x.delete(k); }); } return r; });
  e.respondWith(HEAVY.test(u.pathname) ? caches.match(e.request).then((h) => h || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./', { ignoreSearch: true }))));
});
