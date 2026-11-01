"use client";

/**
 * Google AdMob bridge (Capacitor). On the web these calls are no-ops and the
 * <SafeAdSlot> renders a reserved, inert placeholder so layout never shifts.
 *
 * Policy guard-rails enforced here:
 *  - Banner is placed in a measured safe zone ≥30px away from any keypad target.
 *  - Interstitials are ONLY shown at natural breaks (innings break, match end),
 *    are rate-limited, and the ad unit should be configured as "Display only"
 *    (static image/text) in the AdMob console — no 20–30s unskippable video.
 */

export const ADMOB_IDS = {
  banner: process.env.NEXT_PUBLIC_ADMOB_BANNER_ID || "ca-app-pub-3940256099942544/6300978111",
  interstitial: process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID || "ca-app-pub-3940256099942544/1033173712",
  testing: (process.env.NEXT_PUBLIC_ADMOB_TESTING ?? "true") !== "false",
};

const MIN_INTERSTITIAL_GAP_MS = 4 * 60 * 1000;
let initialized = false;
let lastInterstitial = 0;

async function admob() {
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return null;
  const mod = await import("@capacitor-community/admob");
  if (!initialized) {
    await mod.AdMob.initialize({ initializeForTesting: ADMOB_IDS.testing });
    initialized = true;
  }
  return mod;
}

export async function isNativeApp(): Promise<boolean> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** Show an adaptive banner whose top edge sits at `topPx` (CSS px from viewport top). */
export async function showBannerAt(topPx: number): Promise<boolean> {
  try {
    const m = await admob();
    if (!m) return false;
    await m.AdMob.showBanner({
      adId: ADMOB_IDS.banner,
      adSize: m.BannerAdSize.ADAPTIVE_BANNER,
      position: m.BannerAdPosition.TOP_CENTER,
      margin: Math.max(0, Math.round(topPx)),
      isTesting: ADMOB_IDS.testing,
    });
    return true;
  } catch {
    return false;
  }
}

export async function hideBanner(): Promise<void> {
  try {
    const m = await admob();
    if (m) await m.AdMob.removeBanner();
  } catch {
    /* ignore */
  }
}

/** Static display interstitial at a natural break. Returns true if shown. */
export async function showBreakInterstitial(reason: "INNINGS_BREAK" | "MATCH_END"): Promise<boolean> {
  if (Date.now() - lastInterstitial < MIN_INTERSTITIAL_GAP_MS && reason === "INNINGS_BREAK") return false;
  try {
    const m = await admob();
    if (!m) return false;
    await m.AdMob.prepareInterstitial({ adId: ADMOB_IDS.interstitial, isTesting: ADMOB_IDS.testing });
    await m.AdMob.showInterstitial();
    lastInterstitial = Date.now();
    return true;
  } catch {
    return false;
  }
}
