const CACHE_NAME = "lanestat-cache-v18";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    })
  );
});

self.addEventListener("message", function (event) {
  if (event && event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) {
          return key !== CACHE_NAME;
        }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  if (url.origin !== self.location.origin || url.pathname === self.location.pathname) {
    return;
  }

  const isCatalogJson = url.pathname.endsWith("/hero-images.json");
  const isNavigation = request.mode === "navigate"
    || request.destination === "document"
    || url.pathname.endsWith("/")
    || url.pathname.endsWith("/index.html");

  if (isNavigation || isCatalogJson) {
    event.respondWith(
      fetch(request).then(function (networkResponse) {
        if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
          const responseClone = networkResponse.clone();
          return caches.open(CACHE_NAME).then(function (cache) {
            return cache.put(request, responseClone);
          }).catch(function () {
            return null;
          }).then(function () {
            return networkResponse;
          });
        }
        return networkResponse;
      }).catch(function () {
        if (isCatalogJson) {
          return caches.match(request);
        }
        return caches.match(request).then(function (cached) {
          return cached || caches.match("./index.html").then(function (indexCached) {
            return indexCached || caches.match("./");
          });
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) {
        return cached;
      }
      return fetch(request).then(function (networkResponse) {
        if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
          const responseClone = networkResponse.clone();
          return caches.open(CACHE_NAME).then(function (cache) {
            return cache.put(request, responseClone);
          }).catch(function () {
            return null;
          }).then(function () {
            return networkResponse;
          });
        }
        return networkResponse;
      });
    })
  );
});
