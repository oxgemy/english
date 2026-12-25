/* 2nd Baccalaureate English game app — service worker */
const VERSION = 'bac2-v10';
const CORE = VERSION + '-core';
const RUNTIME = VERSION + '-runtime';
const CORE_FILES = ['./', 'index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'Cairo-400.ttf', 'Cairo-600.ttf', 'Cairo-700.ttf', 'Cairo-900.ttf'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  if (isPage) {
    // network-first for the page so updates land immediately; cache as offline fallback
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CORE).then(c => c.put('index.html', copy));
      return res;
    }).catch(() => caches.match('index.html')));
    return;
  }
  // cache-first for audio/images/fonts/icons; fill cache on first use
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.status === 206) {
      const copy = res.clone();
      caches.open(RUNTIME).then(c => c.put(req, copy)).catch(() => {});
    }
    return res;
  })));
});
