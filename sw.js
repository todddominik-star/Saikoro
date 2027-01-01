// Saikoro service worker: lets the game install and open offline.
// Network first, so new versions show up right away; the cache is the fallback.
// Change the version here and in js/game.js together.
const CACHE = 'saikoro-cache-v3';
const FILES = ['./', './index.html', './style.css', './js/rules.js', './js/whistlet.js', './js/table-rules.js', './js/cards.js', './js/wtable.js', './js/dice.js', './js/sound.js', './js/net.js', './js/game.js', './lib/peerjs.min.js', './lib/qrcode.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('saikoro-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
