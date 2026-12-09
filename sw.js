// Service worker: l'app funziona offline; i contenuti si aggiornano in background.
const VERSIONE = 'v1';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'md.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'content/corsi.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSIONE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSIONE).then(async cache => {
    const hit = await cache.match(e.request);
    const rete = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || rete;
  }));
});
