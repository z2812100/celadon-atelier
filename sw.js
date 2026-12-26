// Service Worker v6.0 — Offline-First PWA Cache for 《天工瓷坊 · Celadon Atelier》
const CACHE_NAME = 'celadon-atelier-v6-0';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './icon.svg',
  './js/math.js',
  './js/audio.js',
  './js/geometry.js',
  './js/shaders.js',
  './js/glazeCanvas.js',
  './js/kintsugi.js',
  './js/kilnCurve.js',
  './js/teapot.js',
  './js/sherdLab.js',
  './js/chronicle.js',
  './js/kilnLab.js',
  './js/museumExport.js',
  './js/storage.js',
  './js/engine.js',
  './js/app.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

// Network-First with Offline Cache Fallback (fresh updates online, 100% playable offline!)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return resp;
      })
      .catch(() => caches.match(e.request))
  );
});
