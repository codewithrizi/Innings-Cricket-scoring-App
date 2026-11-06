/* Innings offline support: the app keeps opening and scoring keeps working without internet.
 * - App code (/_next/static, icons): saved once, reused (file names change with every release).
 * - Pages: always loaded fresh when online; the last copy is used only when there's no internet.
 * - /api is never cached (live data and uploads go straight to the server). */
const STATIC = "innings-static-v1";
const PAGES = "innings-pages-v1";
const MAX_PAGES = 80;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      const keep = [STATIC, PAGES];
      for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_PAGES; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  const isStatic = url.pathname.startsWith("/_next/static/") || /^\/(brand|icons|balls|mediapipe)\//.test(url.pathname) || url.pathname === "/logo.png";
  if (isStatic) {
    e.respondWith(
      (async () => {
        const cache = await caches.open(STATIC);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      })(),
    );
    return;
  }

  const isPage = req.mode === "navigate" || req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (!isPage) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(PAGES);
      try {
        const res = await fetch(req);
        if (res.ok && res.type === "basic") {
          await cache.put(req, res.clone());
          void trim(cache);
        }
        return res;
      } catch (err) {
        const hit = await cache.match(req, { ignoreVary: true });
        if (hit) return hit;
        if (req.mode === "navigate") {
          const home = (await cache.match("/matches", { ignoreVary: true })) || (await cache.match("/", { ignoreVary: true }));
          if (home) return home;
        }
        throw err;
      }
    })(),
  );
});
