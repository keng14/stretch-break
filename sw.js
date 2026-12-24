// Offline support. Bump VERSION (and APP_VERSION in index.html) whenever a file changes.
const VERSION = 'v14';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'scene3d.js', 'three.min.js'];
// cache: 'reload' so a new version never copies stale files out of the browser's HTTP cache
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Big media (3D body, optional photos and voice clips): cache first. Everything else: network first, so an
// update shows on the next open; the cache is only the offline fallback.
const media = u => /\/(img|audio|assets)\//.test(new URL(u).pathname);
const save = (req, res) => { if (res.ok) { const c = res.clone(); caches.open(VERSION).then(k => k.put(req, c)); } return res; };
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(media(r.url)
    ? caches.match(r).then(hit => hit || fetch(r, { cache: 'no-cache' }).then(res => save(r, res)))
    : fetch(r, { cache: 'no-cache' }).then(res => save(r, res)).catch(() => caches.match(r, { ignoreSearch: true })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
