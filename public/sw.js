// =============================================
// sw.js - Offline-first service worker for Lantern static shell and scenes
// =============================================
const CACHE_NAME = "lantern-shell-v1";
const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/scenes/ember-cabin-base.webp",
  "/scenes/ember-cabin-thumb.webp",
  "/scenes/rainy-cafe-base.webp",
  "/scenes/rainy-cafe-thumb.webp",
  "/scenes/night-forest-base.webp",
  "/scenes/night-forest-thumb.webp",
  "/scenes/lamplight-field-base.webp",
  "/scenes/lamplight-field-thumb.webp",
  "/scenes/neon-desk-base.webp",
  "/scenes/neon-desk-thumb.webp",
  "/scenes/fuji-window-base.webp",
  "/scenes/fuji-window-thumb.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          void caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy));
          return response;
        })
        .catch(() => caches.match("/index.html")),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
