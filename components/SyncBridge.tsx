"use client";

import { useEffect } from "react";
import { flushUnsynced, hasUnsynced } from "@/lib/local-matches";

/** Uploads matches scored without internet as soon as the connection (or the app) is back. */
export default function SyncBridge() {
  useEffect(() => {
    const go = () => {
      if (hasUnsynced()) void flushUnsynced();
    };
    go();
    // Offline support: keeps the app opening and the score screen working without internet
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    window.addEventListener("online", go);
    const vis = () => document.visibilityState === "visible" && go();
    document.addEventListener("visibilitychange", vis);
    const t = setInterval(go, 15_000);
    let off: (() => void) | null = null;
    void (async () => {
      try {
        const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
        if (!cap?.isNativePlatform?.()) return;
        const { App } = await import("@capacitor/app");
        const h = await App.addListener("resume", go);
        off = () => void h.remove();
      } catch {
        /* older app build */
      }
    })();
    return () => {
      window.removeEventListener("online", go);
      document.removeEventListener("visibilitychange", vis);
      clearInterval(t);
      off?.();
    };
  }, []);
  return null;
}
