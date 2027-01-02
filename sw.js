// Macht HydroLotse im Browser ohne Internet nutzbar: Alle Dateien der App liegen nach dem ersten Besuch im Browser.
// FASSUNG muss zu APP_VERSION in index.html passen, sonst bekommen Nutzer die neue Fassung nicht (prüft tests/fassung.test.js).
const FASSUNG = '1.24.0', LAGER = 'hydrolotse-' + FASSUNG;
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'logo.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  'js/daten.js', 'js/kern.js', 'js/doktor.js', 'js/aufgaben.js', 'js/duenger.js', 'js/duengerliste.js', 'js/wochenblick.js', 'js/web.js',
  'schrift/atkinson-hyperlegible-latin-400-normal.woff2', 'schrift/atkinson-hyperlegible-latin-700-normal.woff2'];

// Alles oder nichts: Fehlt eine Datei, bleibt die alte Fassung vollständig in Betrieb
self.addEventListener('install', ev => ev.waitUntil(
  caches.open(LAGER).then(l => l.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Eine offene Seite hat schon alles geladen, die neue Fassung gilt ab dem nächsten Öffnen
self.addEventListener('activate', ev => ev.waitUntil(
  caches.keys().then(n => Promise.all(n.filter(x => x.startsWith('hydrolotse-') && x !== LAGER).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', ev => {
  const url = new URL(ev.request.url), ort = new URL('./', self.location).pathname;
  if (ev.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(ort)) return;
  const name = url.pathname.slice(ort.length) || './';
  if (!DATEIEN.includes(name)) return; // Duengerliste.html und alles andere kommt normal aus dem Netz
  ev.respondWith(caches.open(LAGER).then(l => l.match(name)).then(a => a || fetch(ev.request)));
});
