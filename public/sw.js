/* Offline shell for Bengaluru Taxi Simulator.
   Bump CACHE when shipping a new build so old assets are evicted. */
const CACHE = 'bts-v15';
const CORE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/assets/icon.svg',
  '/assets/icon-maskable.svg',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/apple-touch-icon.png',
  '/assets/preview-hero.jpg',
  '/assets/hdri/sky_1k.hdr',
  '/assets/tex/asphalt/diff.jpg',
  '/assets/tex/asphalt/nor.jpg',
  '/assets/tex/asphalt/arm.jpg',
  '/assets/tex/pavers/diff.jpg',
  '/assets/tex/pavers/nor.jpg',
  '/assets/tex/pavers/arm.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Precache the shell, then the hashed JS/CSS referenced by index.html,
      // so a single online visit is enough to play offline afterwards.
      const res = await fetch('/index.html', { cache: 'reload' });
      const html = await res.clone().text();
      await cache.put('/index.html', res);
      const urls = new Set(CORE);
      for (const m of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) urls.add(m[1]);
      await Promise.all([...urls].map((u) => cache.add(u).catch(() => {})));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // App navigation: prefer freshness, fall back to the installed shell offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/index.html', { ignoreVary: true }).then((hit) => hit || caches.match('/', { ignoreVary: true })))
    );
    return;
  }

  // Assets (hashed JS/CSS, textures, HDR): cache-first, then fill the cache.
  // ignoreVary: static hosts may send "Vary: Origin" while the crossorigin
  // script/style requests carry an Origin header, which would otherwise miss.
  event.respondWith(
    caches.match(req, { ignoreVary: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
