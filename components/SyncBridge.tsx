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
    // The offline service worker is retired (it broke the Android app): remove it wherever it was installed
    if ("serviceWorker" in navigator) void navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => void r.unregister())).catch(() => undefined);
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
