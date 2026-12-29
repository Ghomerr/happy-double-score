// Service worker : met l'application en cache pour un usage hors ligne.
// Pensez à incrémenter VERSION à chaque modification des fichiers.
const PREFIX = 'fiches-scores-';
const VERSION = PREFIX + 'v4';
const ASSETS = [
  './',
  'index.html',
  'home.css',
  'home.js',
  'manifest.webmanifest',
  'common/common.css',
  'common/common.js',
  'assets/qr.svg',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',

  'happy-double/',
  'happy-double/index.html',
  'happy-double/app.css',
  'happy-double/app.js',
  'happy-double/regles.pdf',
  'happy-double/assets/sheet.svg',
  'happy-double/assets/qr.svg',
  'happy-double/icons/icon-192.png',
  'happy-double/icons/icon-512.png',

  'darwin/',
  'darwin/index.html',
  'darwin/app.css',
  'darwin/app.js',
  'darwin/assets/carte-monde.webp',
  'darwin/assets/pion-darwin.png',
  'darwin/assets/decouvertes.svg',
  'darwin/assets/boussole.svg',
  'darwin/assets/carte.svg',
  'darwin/assets/publications.svg',
  'darwin/assets/theories.svg',
  'darwin/assets/naturaliste.svg',
  'darwin/assets/qr.svg',
  'darwin/icons/icon-192.png',
  'darwin/icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

// « happy-double- » : anciens caches, avant le passage au multi-jeux. Les caches des autres sites
// hébergés sur le même domaine ne sont pas touchés.
const isOwnCache = k => k.startsWith(PREFIX) || k.startsWith('happy-double-');

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && isOwnCache(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !isFont) return;

  // Cache d'abord, puis mise à jour en arrière-plan (stale-while-revalidate).
  event.respondWith(
    caches.open(VERSION).then(async cache => {
      const cached = await cache.match(request, { ignoreSearch: sameOrigin });
      const network = fetch(request)
        .then(response => {
          if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
          return response;
        })
        .catch(() => (request.mode === 'navigate' ? Response.redirect(self.registration.scope) : Response.error()));
      return cached || network;
    })
  );
});
