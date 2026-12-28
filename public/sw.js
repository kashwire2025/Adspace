const STATIC_CACHE = "adspace-static-v1";

const STATIC_PREFIXES = ["/_next/static/"];
const STATIC_ASSETS = new Set([
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/manifest.webmanifest",
]);

const NEVER_CACHE_PREFIXES = ["/api/", "/auth/", "/payment", "/checkout", "/settlement"];

/**
 * Static-asset cache only.
 *
 * Deliberately NO caching for:
 * - HTML navigations (so authenticated UI is never served from a stale cache)
 * - /api/* and /auth/* (never cache authenticated responses)
 * - /payment, /checkout, /settlement (never cache payment routes)
 *
 * Everything not explicitly listed as static is network-only and is not written
 * to the Cache Storage at all.
 */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request: Request): Promise<Response> {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }

  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    const cache = await caches.open(STATIC_CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (NEVER_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  const isStatic =
    STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) ||
    STATIC_ASSETS.has(url.pathname);

  if (!isStatic) {
    return;
  }

  event.respondWith(cacheFirst(request));
});
