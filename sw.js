const CACHE_NAME = "english-coach-ai-20261218-203034-3e519df";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./style.css",
  "./mascot.js",
  "./ai-news.js",
  "./features.js",
  "./app.js",
  "./manifest.webmanifest",
  "./curriculum.json",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept external APIs (live AI news, translations, Ollama/OpenAI)
  if (url.origin !== self.location.origin) return;

  // Never cache version.json so update checks always hit GitHub Pages
  if (url.pathname.endsWith("/version.json") || url.pathname === "/version.json") {
    event.respondWith(fetch(req, { cache: "no-store" }).catch(() => caches.match(req)));
    return;
  }

  // Network-First for App Shell (HTML, JS, CSS) so iPhone PWA updates immediately when online
  const isAppShell =
    req.mode === "navigate" ||
    /\.(html|js|css|webmanifest)$/i.test(url.pathname) ||
    url.pathname.endsWith("/");

  if (isAppShell) {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((fresh) => {
          if (fresh && fresh.ok) {
            const copy = fresh.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return fresh;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match("./index.html")))
    );
    return;
  }

  // Cache-First with background refresh for static icons & curriculum.json
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        fetch(req)
          .then((fresh) => {
            if (fresh && fresh.ok) {
              caches.open(CACHE_NAME).then((c) => c.put(req, fresh.clone()));
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
