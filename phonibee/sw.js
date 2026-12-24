/* Phonibee PWA service worker v6 — network-first pages, never stale /download */
const CACHE='phonibee-v6';
const SHELL=['/','/index.html','/manifest.webmanifest','/icons/icon-192.png','/icons/icon-512.png','/icons/icon-maskable-512.png','/icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin) return;
 /* downloads always from network, never cached */
 if(u.pathname.endsWith('.apk')||u.pathname.endsWith('.pdf')||u.pathname.startsWith('/booklets/')) return;
 if(e.request.mode==='navigate'){
  /* network-first for every page incl. /download; cache only app shell fallback */
  e.respondWith(fetch(e.request).then(r=>{
    if(u.pathname==='/'||u.pathname==='/index.html'){const c=r.clone();caches.open(CACHE).then(x=>x.put('/index.html',c));}
    return r;
  }).catch(()=> u.pathname.startsWith('/download') ? caches.match('/download') : caches.match('/index.html')));
  return;
 }
 /* audio/image chunks + icons: cache-first, fill on use (offline after first load) */
 e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{
   if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));} return r;
 })));
});
