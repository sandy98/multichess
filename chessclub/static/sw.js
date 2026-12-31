// Lightweight PWA Service Worker for 4Knights (chessclub)
const CACHE_NAME = 'chessclub-v6';
const OFFLINE_URL = '/offline.html';
const SHELL_ASSETS = [
  '/',
  OFFLINE_URL,
  '/css/styles.css',
  '/js/index.js',
  '/manifest.json',
  '/img/knight-logo.png',
  '/img/app-icon-192.png',
  '/js/chess.js',
  '/js/chess.wasm',
  '/js/eco.json'
];

// Heavy, rarely-changing chess engine assets served cache-first for instant loads
const CACHE_FIRST_PATHS = new Set([
  '/js/chess.js',
  '/js/chess.wasm',
  '/js/eco.json',
  '/js/stockfish.js'
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Cache-first for heavy Wasm/ECO/Stockfish binaries
  if (url.origin === self.location.origin && CACHE_FIRST_PATHS.has(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Network-first for HTML pages, APIs, and mutable JS/CSS
  event.respondWith(
    fetch(req)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
            return caches.match(OFFLINE_URL);
          }
          return cached;
        })
      )
  );
});
