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

/**
 * Master switch. Ads stay OFF during Play closed testing; set to true (or set
 * NEXT_PUBLIC_ADS_ENABLED=true) when the app is live. Website code, so no new APK needed.
 */
export const ADS_ENABLED = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";

export const ADMOB_IDS = {
  banner: process.env.NEXT_PUBLIC_ADMOB_BANNER_ID || "ca-app-pub-3849983574472084/9973644544",
  interstitial: process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID || "ca-app-pub-3849983574472084/5379793410",
  testing: process.env.NEXT_PUBLIC_ADMOB_TESTING === "true",
};

const MIN_INTERSTITIAL_GAP_MS = 4 * 60 * 1000;
let initialized = false;
let lastInterstitial = 0;

async function admob() {
  if (!ADS_ENABLED) return null;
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
let bannerOwner: string | null = null;

export async function showBannerAt(topPx: number, owner = "default"): Promise<boolean> {
  bannerOwner = owner;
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

/** Removes the banner only if `owner` still owns it (a newer screen may have taken it). */
export async function hideBanner(owner = "default"): Promise<void> {
  if (bannerOwner !== owner) return;
  bannerOwner = null;
  try {
    const m = await admob();
    if (m) await m.AdMob.removeBanner();
  } catch {
    /* ignore */
  }
}

/**
 * The app's only full-screen ad: shown when the phone that finished the 1st innings
 * taps to start the 2nd. Never at match end, never on a phone that took over scoring.
 * Display-only unit (set "Video" off in AdMob). Returns true if shown.
 */
export async function showInningsBreakAd(): Promise<boolean> {
  if (Date.now() - lastInterstitial < MIN_INTERSTITIAL_GAP_MS) return false;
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
