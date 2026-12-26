/* 2nd Baccalaureate English game app - service worker (shell precache, runtime cache-first) */
const VERSION = 'bac2-v25';
const CORE = VERSION + '-core';
const RUNTIME = VERSION + '-runtime'; /* bac2-v25-runtime: also filled by per-unit offline download */
const PRECACHE = ["./", "index.html", "download.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png", "fonts/Cairo-400.woff2", "fonts/Cairo-600.woff2", "fonts/Cairo-700.woff2", "fonts/Cairo-900.woff2"];
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CORE);
    // Chunked + allSettled: one missing file must not kill the whole offline install.
    for (let i = 0; i < PRECACHE.length; i += 40) {
      const chunk = PRECACHE.slice(i, i + 40);
      const results = await Promise.allSettled(chunk.map(u => cache.add(u)));
      results.forEach((r, j) => { if (r.status === 'rejected') console.warn('precache failed', chunk[j]); });
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  // Delete every old cache; keep only this version's (bac2-v25*), so a
  // downloaded unit in bac2-v25-runtime survives activation.
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
async function rangeResponse(req, cached) {
  // Serve a byte range from the cached full file (audio seeking / Safari).
  const range = req.headers.get('range');
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m) return cached;
  const buf = await cached.clone().arrayBuffer();
  const total = buf.byteLength;
  let start = m[1] === '' ? Math.max(0, total - Number(m[2] || 0)) : Number(m[1]);
  let end = m[2] === '' || m[1] === '' ? total - 1 : Math.min(Number(m[2]), total - 1);
  if (start > end || start >= total) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
  }
  const body = buf.slice(start, end + 1);
  return new Response(body, {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
      'Content-Length': String(body.byteLength),
      'Accept-Ranges': 'bytes'
    }
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.toLowerCase().endsWith('.apk')) return; // download: network only, never cached
  const isDownload = url.pathname.endsWith('/download') || url.pathname.endsWith('download.html');
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  if (isPage) {
    // network-first for pages so updates land immediately; cache each page
    // under its OWN key (landing must never overwrite the app shell).
    const key = isDownload ? 'download.html' : 'index.html';
    e.respondWith(fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CORE).then(c => c.put(key, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(key, { ignoreSearch: true })));
    return;
  }
  // Cache-first for everything else same-origin (audio/, img/, data/,
  // fonts/, icons/, manifest): shell hits come from CORE, unit content
  // from RUNTIME (runtime-filled or downloaded per unit), misses are
  // fetched once and stored in RUNTIME. Range requests are served from
  // the cached full file; 206 partials are never stored.
  const isRange = req.headers.has('range');
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return isRange ? rangeResponse(req, hit) : hit;
    const res = await fetch(req);
    if (res.ok && res.status === 200) { // never cache 206 partials
      const copy = res.clone();
      caches.open(RUNTIME).then(c => c.put(req.url, copy)).catch(() => {});
    }
    return res;
  })());
});
