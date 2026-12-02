// Retired service worker. The previous one pre-cached paths that don't exist
// under the /tech-intel/ base and served stale files cache-first. This version
// clears its caches and unregisters itself for any browser that still has it.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll())
      .then((clients) => clients.forEach((c) => c.navigate(c.url))),
  );
});
