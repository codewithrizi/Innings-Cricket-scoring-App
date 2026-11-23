"use client";

import { useEffect, useId, useLayoutEffect, useState } from "react";
import { hideBanner, showBanner } from "@/lib/ads";
import { loadFlags } from "@/lib/use-features";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** True inside the Android app with ads switched on (sync check, so the slot is reserved before first paint). */
function useNativeShell(): boolean {
  const [native, setNative] = useState(false);
  useIsoLayoutEffect(() => {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    let live = true;
    void loadFlags().then((f) => live && setNative(f.ads));
    return () => {
      live = false;
    };
  }, []);
  return native;
}

/** Shows the bottom banner while this screen is open. One banner on screen at a time. */
function useNativeBanner(on: boolean) {
  const owner = useId();
  useEffect(() => {
    if (!on) return;
    void showBanner(owner);
    return () => {
      void hideBanner(owner);
    };
  }, [on, owner]);
}

/**
 * Room for the banner at the bottom of a fixed (non-scrolling) area, e.g. under the scoring keypad.
 * - The native banner is anchored to the bottom of the screen; this keeps the keys above it.
 * - 24px dead-zone between the last key and the ad.
 * - Website: renders nothing (no ads on the web, keeps the screen clean).
 */
export default function SafeAdSlot({ enabled = true, className = "" }: { enabled?: boolean; className?: string }) {
  const native = useNativeShell();
  useNativeBanner(native && enabled);
  if (!enabled || !native) return null;
  return <div aria-hidden data-ad-safe-zone className={`pointer-events-none w-full ${className}`} style={{ height: "calc(var(--ad-h, 0px) + 24px)" }} />;
}

/**
 * Banner for scrolling pages (live score, scorecard, results). The banner is at the bottom of the
 * screen and the bottom navigation moves up above it (IOSBottomNav uses --ad-h); this spacer keeps
 * the last content clear of both.
 */
export function StickyAdBar() {
  const native = useNativeShell();
  useNativeBanner(native);
  if (!native) return null;
  return <div aria-hidden style={{ height: "var(--ad-h, 0px)" }} />;
}
