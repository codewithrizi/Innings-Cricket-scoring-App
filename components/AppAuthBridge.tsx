"use client";

import { useEffect } from "react";
import { finishAppGoogleLogin, isNativeShell } from "@/lib/app-auth-client";

/** Listens for innings://auth links coming back from the Chrome sign-in tab. */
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
        });
        if (cancelled) h.remove();
        else remove = () => void h.remove();
        const launch = await App.getLaunchUrl();
        if (!cancelled && launch?.url?.startsWith("innings://")) void finishAppGoogleLogin(launch.url);
      } catch {}
    })();
    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);
  return null;
}
