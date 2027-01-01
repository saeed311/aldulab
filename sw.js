/* «الدولاب» service worker — update-safe shell.
   User data and photos live in IndexedDB only, never in HTTP cache.
   Bump VERSION (and js/version.js) on every release.

   Update contract (v13, after دكتور سعيد kept seeing the old broken
   build): a new worker skips waiting and claims clients immediately,
   navigations are network-first so the shell is never stale online,
   and static assets are stale-while-revalidate inside the versioned
   cache. Offline still works from the precached shell. */
const VERSION = 'aldulab-v17';
const PRECACHE = [
  './', './index.html', './manifest.webmanifest',
  './css/tokens.css', './css/base.css', './css/components.css',
  './css/screens.css', './js/main.js', './js/router.js',
  './js/version.js', './js/ui/common.js', './js/ui/anim.js',
  './js/ui/motion.js', './js/ui/sound.js', './js/ui/today.js',
  './js/ui/wardrobe.js', './js/ui/item.js', './js/ui/add.js',
  './js/ui/outfits.js', './js/ui/stats.js', './js/ui/settings.js',
  './js/ui/icon-picker.js', './js/ui/defs.js', './js/ui/pattern-picker.js',
  './js/ui/mannequin.js', './js/ui/garment-3d.js', './js/domain/colors.js',
  './js/domain/definitions.js', './js/domain/status.js', './js/domain/patterns.js',
  './js/domain/rotation.js', './js/domain/rules.js', './js/domain/suggest.js',
  './js/domain/garment-icons.js', './js/domain/organize.js', './js/data/db.js',
  './js/data/repo.js', './js/data/photos.js', './js/data/backup.js',
  './assets/icons.svg', './assets/icon.svg', './assets/icon-maskable.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // cache:'reload' bypasses the HTTP cache (GitHub Pages serves
    // max-age=600) so the new version precaches truly fresh files.
    const results = await Promise.allSettled(PRECACHE.map((url) =>
      cache.add(new Request(url, { cache: 'reload' }))));
    results.forEach((r, i) => {
      if (r.status === 'rejected') console.warn('[sw] precache missed', PRECACHE[i], r.reason);
    });
    // Activate NOW instead of waiting for every tab/app window to close —
    // that wait is what stranded the installed PWA on the old version.
    await self.skipWaiting();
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
  if (event.data?.type === 'GET_VERSION') event.ports?.[0]?.postMessage({ version: VERSION });
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never intercept cross-origin

  // Navigations: network-first. Online, the phone always gets the
  // current shell (and with it the current JS); offline, the precached
  // shell answers. Never serve a stale shell while online.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const res = await fetch(request, { cache: 'no-cache' });
        if (res.ok) cache.put('./index.html', res.clone());
        return res;
      } catch (err) {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
        throw err;
      }
    })());
    return;
  }

  // Static assets: stale-while-revalidate inside the versioned cache.
  // The versioned precache is already fresh for this release; the
  // background revalidation keeps same-version fixes flowing too.
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(request, { ignoreSearch: true });
    const network = fetch(request, { cache: 'no-cache' }).then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    }).catch(() => null);
    if (hit) {
      event.waitUntil(network);
      return hit;
    }
    const res = await network;
    if (res) return res;
    throw new Error('offline and not cached: ' + url.pathname);
  })());
});
