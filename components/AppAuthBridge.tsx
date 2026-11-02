"use client";

import { useEffect } from "react";
import { finishAppGoogleLogin, isNativeShell } from "@/lib/app-auth-client";

/** Opens a tapped Innings https link inside this WebView. */
function openInnings(url: string) {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && u.host === location.host && !u.pathname.startsWith("/api/")) {
      location.href = u.pathname + u.search;
    }
  } catch {}
}

/**
 * Handles links the app is opened with:
 * - innings://auth?t=… coming back from the Chrome sign-in tab
 * - https://…/join-player/… etc. tapped in WhatsApp (Android App Links)
 */
export default function AppAuthBridge() {
  useEffect(() => {
    if (!isNativeShell()) return;
    let remove: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { App } = await import("@capacitor/app");
        const h = await App.addListener("appUrlOpen", ({ url }) => {
          if (url?.startsWith("innings://")) void finishAppGoogleLogin(url);
          else if (url) openInnings(url);
        });
        if (cancelled) h.remove();
        else remove = () => void h.remove();
        const launch = await App.getLaunchUrl();
        let seen = false;
        try {
          seen = sessionStorage.getItem("innings:launch-url") === launch?.url;
          if (launch?.url) sessionStorage.setItem("innings:launch-url", launch.url);
        } catch {}
        if (!cancelled && launch?.url && !seen) {
          if (launch.url.startsWith("innings://")) void finishAppGoogleLogin(launch.url);
          else if (new URL(launch.url).pathname !== location.pathname) openInnings(launch.url);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);
  return null;
}
