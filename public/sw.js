const CACHE_NAME = 'ns-arabic-v2.1';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/css/style.css?v=2.1',
  '/js/app.js?v=2.1',
  '/data/episodes.json',
  '/manifest.json',
  '/assets/icon.svg',
  '/assets/images/train.webp',
  '/assets/images/bus.webp',
  '/assets/images/car.webp',
  '/assets/images/bicycle.webp',
  '/assets/images/ship.webp',
  '/assets/images/airplane.webp',
  '/assets/images/helicopter.webp',
  '/assets/images/motorcycle.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;

  // Cache-first for immutable episode audio packs & images
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/data/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with cache fallback for HTML/CSS/JS
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
