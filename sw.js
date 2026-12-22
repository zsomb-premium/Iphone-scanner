// Offline működés. Minden verzió egyben, a saját tárolójába töltődik le, így régi és új fájl sosem keveredik.
// Módosítás után a verziószámot növelni kell, ettől frissül az app a telefonon.
const PREFIX = 'szkenner-';
const CACHE = PREFIX + 'v7';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './i18n.js',
  './docdetect.js',
  './live.js',
  './livework.js',
  './enhance.js',
  './enhancework.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // csak a saját régi verzióinkat töröljük (ugyanazon a címen más oldalad is lehet)
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => (await cache.match(req, { ignoreSearch: true })) || fetch(req))
  );
});
