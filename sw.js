// Event Companion — service worker
//
// Goal: make the schedule open instantly and survive flaky cell signal.
// Three caches, three strategies:
//
//   1. Shell (HTML, CSS, JS, icons, manifest) — cache-first.
//      Refilled when SW_VERSION below is bumped.
//   2. Data (events.json, config.json, map-data.js, etc.) — stale-while-revalidate.
//   3. Google Fonts — cache-first in its own bucket.
//
// Bump this string to invalidate the shell cache on the next visit.
const SW_VERSION = "v1.0.0";

const SHELL_CACHE = "event-shell-" + SW_VERSION;
const DATA_CACHE = "event-data";
const FONTS_CACHE = "event-fonts";
const OWNED_CACHES = new Set([SHELL_CACHE, DATA_CACHE, FONTS_CACHE]);

const SHELL_ASSETS = [
  "/",
  "/index.html",
  "/themes.css",
  "/styles.css",
  "/app.js",
  "/config.json",
  "/site.webmanifest",
  "/favicon-16.png",
  "/favicon-32.png",
  "/apple-touch-icon.png",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  "/logo.png",
];

const DATA_PATHS = new Set([
  "/config.json",
  "/events.json",
  "/music.json",
  "/camp-aliases.json",
  "/map-data.js",
  "/map-locations.json",
  "/theme.css",
]);

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      const ok = [];
      for (const p of SHELL_ASSETS) {
        try {
          const resp = await fetch(new Request(p, { cache: "reload" }));
          if (resp && resp.ok) {
            await cache.put(p, resp);
            ok.push(p);
          }
        } catch {}
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.map(n => {
          if ((n.startsWith("event-") || n.startsWith("otherworld-")) && !OWNED_CACHES.has(n)) {
            return caches.delete(n);
          }
          return null;
        })
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(req, FONTS_CACHE));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (DATA_PATHS.has(url.pathname)) {
    event.respondWith(staleWhileRevalidate(req, DATA_CACHE));
    return;
  }

  const isNavigation = req.mode === "navigate";
  const isShellPath =
    SHELL_ASSETS.includes(url.pathname) ||
    (isNavigation && url.pathname === "/");
  if (isShellPath) {
    event.respondWith(cacheFirst(req, SHELL_CACHE));
    return;
  }
  if (isNavigation) {
    event.respondWith(networkFirstWithShellFallback(req));
  }
});

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  if (cached) {
    fetch(req)
      .then(resp => { if (resp && resp.ok) cache.put(req, resp.clone()); })
      .catch(() => {});
    return cached;
  }
  const resp = await fetch(req);
  if (resp && resp.ok) cache.put(req, resp.clone());
  return resp;
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  const networkPromise = fetch(req)
    .then(resp => {
      if (resp && resp.ok) cache.put(req, resp.clone());
      return resp;
    })
    .catch(() => null);
  return cached || (await networkPromise) || new Response("", { status: 504 });
}

async function networkFirstWithShellFallback(req) {
  try {
    const resp = await fetch(req);
    if (resp && resp.ok) return resp;
    throw new Error("non-ok");
  } catch {
    const cache = await caches.open(SHELL_CACHE);
    const fallback = await cache.match("/index.html");
    return fallback || new Response("", { status: 504 });
  }
}
