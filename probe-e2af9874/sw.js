/* Offline: erst das Netz (damit Änderungen sofort ankommen), ohne Netz oder nach 4 Sekunden der Speicher. */
const SPEICHER = 'zettelini';
/* Die Tellerbilder stehen in daten/bilder.js */
self.window = self;
importScripts('daten/bilder.js');
const DATEIEN = ['./', 'index.html', 'stil.css', 'logik.js', 'sync.js', 'app.js', 'manifest.webmanifest', 'daten/zutaten.js', 'daten/preise-aldi-nord.js', 'daten/rezepte.js', 'daten/bilder.js',
  'schriften/patrickhand-latin.woff2', 'bilder/papier.png', 'bilder/symbol-192.png', 'bilder/symbol-512.png',
  ...['tuer', 'tuer-interview', 'tuer-pc', 'tuer-quer', 'tuer-tablet'].map(n => `bilder/${n}.jpg`),
  ...['tuer.jpg', 'klebestreifen.webp', ...['gelb', 'rosa', 'blau', 'gruen', 'orange', 'lila', 'mint'].map(f => `zettel-${f}.webp`)].map(n => 'bilder/druck-' + n),
  ...['fischstaebchen', 'gemuesereis', 'haehnchen', 'kartoffelgratin', 'linsensuppe', 'pfannkuchen', 'pizza', 'spaghetti'].map(n => `bilder/teller-${n}.webp`),
  ...Object.values(self.BILDER || {}).map(f => 'bilder/' + f)];

self.addEventListener('install', e => e.waitUntil(caches.open(SPEICHER)
  .then(c => c.addAll(DATEIEN.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const q = e.request;
  if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  const netz = fetch(q.url, { cache: 'no-cache' }).then(async a => {
    if (a.ok) await (await caches.open(SPEICHER)).put(q.url, a.clone());
    return a;
  });
  const gespeichert = () => caches.match(q.url, { ignoreSearch: true });
  e.respondWith(Promise.race([netz, new Promise((_, nein) => setTimeout(nein, 4000))])
    .catch(async () => (await gespeichert()) || netz));
  e.waitUntil(netz.catch(() => {}));
});
