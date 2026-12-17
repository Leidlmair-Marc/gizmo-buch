// Service Worker: macht die App offline nutzbar.
//
// BEI JEDEM UPDATE: VERSION erhöhen (z. B. 1.0.0 -> 1.0.1), sonst sieht die installierte App
// die Änderungen nie. Neue Dateien zusätzlich unten in ASSETS eintragen.
// Die Einträge und Fotos liegen in IndexedDB und werden davon nicht berührt.
const VERSION = '1.0.0';
const PREFIX = 'gizmo-buch-';
const CACHE = PREFIX + VERSION;

const ICONS = [
  'foto-1-miau', 'foto-2-karton', 'foto-3-polaroid', 'foto-4-schlaf', 'foto-5-kuschel',
  'eigen-1-gesicht', 'eigen-2-karton', 'eigen-3-buch', 'eigen-4-schlaf', 'eigen-5-miau',
];

const ASSETS = [
  './',
  'index.html',
  'css/styles.css',
  'js/boot.js',
  'js/app.js',
  'js/backup.js',
  'js/card.js',
  'js/chart.js',
  'js/data.js',
  'js/db.js',
  'js/icons.js',
  'js/moments.js',
  'js/photos.js',
  'js/share.js',
  'js/ui.js',
  'js/util.js',
  'js/views/diary.js',
  'js/views/firsts.js',
  'js/views/gizmo.js',
  'js/views/growth.js',
  'js/views/install.js',
  'js/views/start.js',
  'js/views/welcome.js',
  'img/welcome.jpg',
  'img/nap.jpg',
  'icons/foto-2-karton/icon-192.png',
  ...ICONS.map((key) => `icons/${key}/apple-touch-icon.png`),
  ...ICONS.map((key) => `manifests/${key}.webmanifest`),
];

self.addEventListener('install', (event) => {
  // cache: 'reload' umgeht den Browser-Cache, damit wirklich die neuen Dateien geladen werden.
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  // Nur eigene alte Caches löschen: andere GitHub-Pages-Seiten teilen sich den Speicherort.
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true });
    return cached || fetch(request);
  }));
});
