const CACHE = 'sengoku-chronicle-v011';
const ASSETS = [
  './', './index.html', './app.js?v=011', './style.css?v=011', './world.js',
  './sengoku-engine.js?v=011', './engine.js?v=032e', './roster.js?v=030', './npb.js?v=030',
  './chronicle-events.js?v=032e', './chronicle-ui.js?v=032e', './chronicle-ui.css?v=032e',
  './manifest.json?v=011', './icon-192.png?v=011', './icon-512.png?v=011', './art-warlords.webp?v=011',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.delete('sengoku-chronicle-v01').then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  e.respondWith(caches.open(CACHE).then(cache => {
    if (e.request.mode === 'navigate') return fetch(e.request).catch(() => cache.match('./index.html'));
    return cache.match(e.request).then(response => response || fetch(e.request));
  }));
});
