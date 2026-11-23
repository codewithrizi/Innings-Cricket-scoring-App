"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { hideBanner, showBannerAt } from "@/lib/ads";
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

/** Puts the single native banner exactly over `ref`. One banner on screen at a time. */
function useNativeBanner(ref: React.RefObject<HTMLDivElement | null>, on: boolean) {
  const owner = useId();
  useEffect(() => {
    if (!on || !ref.current) return;
    const place = () => {
      const top = ref.current?.getBoundingClientRect().top ?? 0;
      void showBannerAt(top, owner);
    };
    place();
    // Resize fires in bursts (keyboard, rotation, the banner itself settling): wait until it's done,
    // and showBannerAt ignores a move of a few pixels, so a loaded ad isn't thrown away and re-requested.
    let t: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(place, 400);
    };
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", onResize);
      void hideBanner(owner);
    };
  }, [on, owner, ref]);
}

/**
 * Banner slot inside a fixed (non-scrolling) area, e.g. above the scoring keypad.
 * - 32px dead-zone above/below so no key sits within 30px of the ad.
 * - Fixed height so the keypad never moves when the ad loads.
 * - Website: renders nothing (no ads on the web, keeps the screen clean).
 */
export default function SafeAdSlot({ enabled = true, className = "my-8" }: { enabled?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const native = useNativeShell();
  useNativeBanner(ref, native && enabled);
  if (!enabled || !native) return null;
  return (
    <div className={className} aria-hidden>
      <div ref={ref} data-ad-safe-zone className="pointer-events-none h-[52px] w-full" />
    </div>
  );
}

/**
 * Banner pinned just above the bottom navigation, for scrolling pages
 * (live score, scorecard, results). Adds a spacer so no content hides behind it.
 */
export function StickyAdBar() {
  const ref = useRef<HTMLDivElement>(null);
  const native = useNativeShell();
  useNativeBanner(ref, native);
  if (!native) return null;
  return (
    <>
      <div className="h-[64px]" aria-hidden />
      <div
        ref={ref}
        aria-hidden
        className="pointer-events-none fixed inset-x-0 z-40 h-[56px] bg-canvas"
        style={{ bottom: "calc(92px + env(safe-area-inset-bottom))" }}
      />
    </>
  );
}
