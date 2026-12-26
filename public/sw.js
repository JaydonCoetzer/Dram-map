// Network first, so updates show straight away. The cache is only an offline fallback.
// Requests to other sites (Supabase) are never touched, so personal data is never cached here.
const CACHE = 'potstill-1';
const HOME = self.registration.scope;
self.addEventListener('install', (event) => {
  self.skipWaiting();
  // Hosts that answer deep links with a 404 page never refresh this copy, so fetch it up front.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(HOME)).catch(() => {}));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // The site used to be called Whisky Kompas, so clear those copies too.
      for (const name of await caches.keys())
        if (/^(potstill|whisky-kompas)-/.test(name) && name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // Every page is the same document.
  const key = request.mode === 'navigate' ? HOME : request;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.status === 200) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)));
        }
        return response;
      })
      .catch(async () => (await caches.match(key)) ?? Response.error()),
  );
});
