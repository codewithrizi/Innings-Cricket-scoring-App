/* Retired: the offline service worker broke the Android app (pages served through it lose the
 * app's identity and the native bridge). This version removes itself and its caches, then reloads
 * open pages straight from the network. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) await caches.delete(k);
      await self.registration.unregister();
      const wins = await self.clients.matchAll({ type: "window" });
      for (const w of wins) {
        try {
          const u = new URL(w.url);
          const next = u.pathname === "/get-app" ? u.searchParams.get("next") || "/" : u.pathname + u.search;
          w.navigate(next);
        } catch (_) {}
      }
    })(),
  );
});
