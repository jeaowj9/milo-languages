// The app itself is saved on first open. Audio is saved by js/audio.js, in its own cache.
// FILES and VERSION are filled in by build/pack.py.
const VERSION = 'cb9862038b', CACHE = 'milo-app-' + VERSION, FILES = ["./", "LICENCES.txt", "app.css", "audio/index.json", "data/el.json", "data/es.json", "fonts/greek.woff2", "fonts/latin.woff2", "icons/180.png", "icons/192.png", "icons/512.png", "js/app.js", "js/audio.js", "js/course.js", "js/lesson.js", "js/scene.js", "js/store.js", "js/util.js", "manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(CACHE); await Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); })); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('milo-app-') && n !== CACHE) await caches.delete(n); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(CACHE), r = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }); return r || fetch(e.request); })());
});
