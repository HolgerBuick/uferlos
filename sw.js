// Offline-Betrieb und automatische Updates.
// VERSION und FILES schreibt tools/stamp.mjs. Aendert sich eine Datei, aendert sich VERSION: der Browser laedt
// die neue Fassung komplett im Hintergrund, erst danach wird umgeschaltet. So mischen sich nie alte und neue Dateien.
const VERSION = 'bd4d039617';
const FILES = ["./","style.css","manifest.webmanifest","js/app.js","js/audio.js","js/city.js","js/districts.js","js/gen.js","js/input.js","js/levels.js","js/main.js","js/net.js","js/post.js","js/render.js","js/sim.js","js/skins.js","js/worlds.js","vendor/three.module.min.js","fonts/marcellus-latin-400-normal.woff2","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png"];
const CACHE = 'lichtbruch-' + VERSION;
const load = async () => { const c = await caches.open(CACHE); await Promise.all(FILES.map(async f => { if (!(await c.match(f))) { const r = await fetch(new Request(f, { cache: 'reload' })); if (!r.ok) throw new Error(f); await c.put(f, r); } })); };
self.addEventListener('install', e => e.waitUntil(load().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('lichtbruch-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
// Andere Spiele unter derselben Adresse koennten den Speicher leeren: dann still wieder auffuellen
self.addEventListener('message', e => { if (e.data === 'pruefen') e.waitUntil(load().catch(() => {})); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate';
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(page ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
