// Königsnacht: Offline-Speicher. Mit Netz immer die frische Version laden, ohne Netz die gespeicherte.
// Bei jeder Änderung an Spieldateien die Zahl bei VERSION erhöhen.
const VERSION = 'koenigsnacht-v2';
const FILES = ['./apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './index.html', './js/areas.js', './js/book.js', './js/catalog.js', './js/dungeon_look.js', './js/game.js', './js/gear_look.js', './js/gear_preview.js', './js/items.js', './js/look.js', './js/professions.js', './js/shop.js', './js/sound.js', './js/talents.js', './lib/addons/geometries/RoundedBoxGeometry.js', './lib/addons/utils/BufferGeometryUtils.js', './lib/three.module.js', './manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('./index.html'))));
});
