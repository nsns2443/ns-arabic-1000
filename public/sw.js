const CACHE_NAME = 'smartarabic-v2.5';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/css/style.css?v=2.5',
  '/js/app.js?v=2.5',
  '/data/curriculum.bin',
  '/manifest.json',
  '/assets/icon-192.png?v=2.5',
  '/assets/icon-512.png?v=2.5',
  '/assets/icon-maskable-192.png?v=2.5',
  '/assets/icon-maskable-512.png?v=2.5',
  '/assets/apple-touch-icon.png?v=2.5',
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
