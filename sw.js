/* Academia Match Duel - Service Worker
   Cache-first for shell + assets so the game runs offline after first load. */
const CACHE_VERSION = 'amd-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './game.js',
  './manifest.webmanifest',
  './assets/bg.png',
  './assets/char_player.png',
  './assets/char_enemy.png',
  './assets/piece_star.png',
  './assets/piece_drop.png',
  './assets/piece_leaf.png',
  './assets/piece_flower.png',
  './assets/piece_heart.png',
  './assets/piece_pearl.png',
  './assets/piece_gem.png',
  './assets/skill_burst.png',
  './assets/skill_heal.png',
  './assets/skill_refresh.png',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (!res || res.status !== 200 || res.type === 'opaque') return res;
        const copy = res.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
        return res;
      }).catch(() => cached);
    })
  );
});
