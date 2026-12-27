/* «الدولاب» service worker: precache the shell, cache-first same-origin.
   User data and photos live in IndexedDB only, never in HTTP cache.
   Bump VERSION on every release; old caches are deleted on activate. */
const VERSION = 'aldulab-v3';
const PRECACHE = [
  './', './index.html', './manifest.webmanifest',
  './css/tokens.css', './css/base.css', './css/components.css', './css/screens.css',
  './js/main.js', './js/router.js',
  './js/ui/common.js', './js/ui/anim.js', './js/ui/today.js',
  './js/ui/wardrobe.js', './js/ui/item.js', './js/ui/add.js', './js/ui/outfits.js',
  './js/ui/stats.js', './js/ui/settings.js',
  './js/domain/colors.js', './js/domain/definitions.js', './js/domain/rotation.js', './js/domain/rules.js',
  './js/domain/suggest.js',
  './js/data/db.js', './js/data/repo.js', './js/data/photos.js', './js/data/backup.js',
  './assets/icons.svg', './assets/icon.svg', './assets/icon-maskable.svg',
  './assets/icon-192.png', './assets/icon-512.png',
  './assets/icon-maskable-192.png', './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const results = await Promise.allSettled(PRECACHE.map((url) => cache.add(url)));
    results.forEach((r, i) => {
      if (r.status === 'rejected') console.warn('[sw] precache missed', PRECACHE[i], r.reason);
    });
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never intercept cross-origin
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone());
      return res;
    } catch (err) {
      if (request.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
