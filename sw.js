// Offline cache: bump VERSION whenever a file changes.
const VERSION = 'v11';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'scene3d.js', 'three.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// The 3D body and optional photos/voice clips are cached the first time they load, so they also work offline later.
const media = u => /\/(img|audio|assets)\//.test(new URL(u).pathname);
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request).then(res => {
  if (res.ok && media(e.request.url)) { const c = res.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); }
  return res;
}))));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
