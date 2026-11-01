"use client";

import { useEffect, useRef, useState } from "react";
import { hideBanner, isNativeApp, showBannerAt } from "@/lib/ads";

/**
 * Reserved eye-level banner slot.
 * - Hard 32px (≥30px requirement) dead-zone above and below, enforced with margin
 *   so no keypad target can ever sit within 30px of the ad.
 * - The slot height is fixed (adaptive banners are ≤ 60dp on phones) so the
 *   keypad never moves when the ad loads — preventing accidental taps.
 * - On Android the native AdMob banner is positioned exactly over this slot;
 *   on the web an inert placeholder is shown.
 */
export default function SafeAdSlot({ enabled = true }: { enabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [native, setNative] = useState(false);

  useEffect(() => {
    let alive = true;
    void isNativeApp().then((n) => alive && setNative(n));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!native || !enabled || !ref.current) return;
    const place = () => {
      const top = ref.current?.getBoundingClientRect().top ?? 0;
      void showBannerAt(top);
    };
    place();
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("resize", place);
      void hideBanner();
    };
  }, [native, enabled]);

  if (!enabled) return null;
  return (
    <div className="my-8" aria-hidden={native}>
      <div
        ref={ref}
        data-ad-safe-zone
        className="pointer-events-none flex h-[60px] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/[0.07] bg-white/[0.015]"
      >
        {!native && <span className="text-[10px] uppercase tracking-[0.2em] text-steel-700">Advertisement</span>}
      </div>
    </div>
  );
}
