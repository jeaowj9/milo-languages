// The app itself is saved on first open. Audio is saved by js/audio.js, in its own cache.
// FILES and VERSION are filled in by build/pack.py.
const VERSION = '__V__', CACHE = 'milo-app-' + VERSION, FILES = __F__;
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(CACHE); await Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); })); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('milo-app-') && n !== CACHE) await caches.delete(n); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(CACHE), r = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }); return r || fetch(e.request); })());
});
