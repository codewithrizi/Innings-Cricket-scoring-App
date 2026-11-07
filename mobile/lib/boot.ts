"use client";

import { SERVER } from "./server";

/**
 * Runs once, before any screen: data requests written for the website ("/api/...")
 * go to the live server, because the screens themselves now live inside the app.
 */
if (typeof window !== "undefined" && !(window as unknown as { __inningsBoot?: boolean }).__inningsBoot) {
  (window as unknown as { __inningsBoot?: boolean }).__inningsBoot = true;
  const orig = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === "string" && input.startsWith("/api/")) return orig(SERVER + input, { credentials: "include", ...init });
    if (input instanceof URL && input.origin === location.origin && input.pathname.startsWith("/api/")) return orig(SERVER + input.pathname + input.search, { credentials: "include", ...init });
    if (input instanceof Request) {
      const u = new URL(input.url);
      if (u.origin === location.origin && u.pathname.startsWith("/api/")) return orig(new Request(SERVER + u.pathname + u.search, input), init);
    }
    return orig(input, init);
  }) as typeof fetch;
}

export {};
