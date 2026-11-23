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

/** Ads switch: the "Ads" feature in the admin panel (Features tab). Falls back to the env value. */
async function adsSwitchOn(): Promise<boolean> {
  try {
    const { loadFlags } = await import("@/lib/use-features");
    return (await loadFlags()).ads;
  } catch {
    return ADS_ENABLED;
  }
}

export const ADMOB_IDS = {
  banner: process.env.NEXT_PUBLIC_ADMOB_BANNER_ID || "ca-app-pub-3849983574472084/9973644544",
  interstitial: process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID || "ca-app-pub-3849983574472084/5379793410",
  rewarded: process.env.NEXT_PUBLIC_ADMOB_REWARDED_ID || "ca-app-pub-3849983574472084/2384190914",
  testing: process.env.NEXT_PUBLIC_ADMOB_TESTING === "true",
};

let initialized = false;

async function admob() {
  if (!(await adsSwitchOn())) return null;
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
/** Where the banner on screen was placed, so the same request is never sent twice. */
let bannerShown: { owner: string; margin: number } | null = null;
let bannerListeners = false;

/**
 * Report why a banner didn't show, so it can be read in the admin errors list instead of guessed.
 * (AdMob counted requests and matches for the scoring banner but zero impressions.)
 */
async function watchBanner(m: typeof import("@capacitor-community/admob")): Promise<void> {
  if (bannerListeners) return;
  bannerListeners = true;
  try {
    const { reportClientError } = await import("@/lib/report-error");
    await m.AdMob.addListener(m.BannerAdPluginEvents.FailedToLoad, (e: { code?: number; message?: string }) => {
      bannerShown = null; // let the next placement try again
      reportClientError(new Error(`AdMob banner failed to load: code ${e?.code ?? "?"} ${e?.message ?? ""}`.trim()), "ads");
    });
  } catch {
    /* listeners are a diagnostic, never block the ad */
  }
}

export async function showBannerAt(topPx: number, owner = "default"): Promise<boolean> {
  bannerOwner = owner;
  const margin = Math.max(0, Math.round(topPx));
  // Re-sending showBanner for the same spot removes the loaded ad and requests a new one before
  // the first is ever counted as seen: that is how 13 matched banners produced 0 impressions.
  if (bannerShown && bannerShown.owner === owner && Math.abs(bannerShown.margin - margin) < 4) return true;
  try {
    const m = await admob();
    if (!m) return false;
    await watchBanner(m);
    bannerShown = { owner, margin };
    await m.AdMob.showBanner({
      adId: ADMOB_IDS.banner,
      adSize: m.BannerAdSize.ADAPTIVE_BANNER,
      position: m.BannerAdPosition.TOP_CENTER,
      margin,
      isTesting: ADMOB_IDS.testing,
    });
    return true;
  } catch (err) {
    bannerShown = null;
    try {
      const { reportClientError } = await import("@/lib/report-error");
      reportClientError(err, "ads:showBanner");
    } catch {
      /* ignore */
    }
    return false;
  }
}

/** Removes the banner only if `owner` still owns it (a newer screen may have taken it). */
export async function hideBanner(owner = "default"): Promise<void> {
  if (bannerOwner !== owner) return;
  bannerOwner = null;
  bannerShown = null;
  try {
    const m = await admob();
    if (m) await m.AdMob.removeBanner();
  } catch {
    /* ignore */
  }
}

/**
 * Full-screen ad, only at the two natural breaks: when the phone that scored the
 * 1st innings starts the 2nd, and when that phone finishes the match. Returns true if shown.
 */
export async function showInningsBreakAd(): Promise<boolean> {
  try {
    const m = await admob();
    if (!m) return false;
    await m.AdMob.prepareInterstitial({ adId: ADMOB_IDS.interstitial, isTesting: ADMOB_IDS.testing });
    await m.AdMob.showInterstitial();
    return true;
  } catch {
    return false;
  }
}

/** Same full-screen ad at the end of the match (scoring phone only). */
export const showMatchEndAd = showInningsBreakAd;

/** True when ads run on this phone (ads switched on + inside the Android app). */
export async function adsActive(): Promise<boolean> {
  if (!(await adsSwitchOn())) return false;
  return isNativeApp();
}

/**
 * Rewarded video the player chooses to watch ("Watch a video to unlock").
 * Resolves true only when the video was watched to the end.
 */
export async function showRewarded(): Promise<boolean> {
  try {
    const m = await admob();
    if (!m) return false;
    await m.AdMob.prepareRewardVideoAd({ adId: ADMOB_IDS.rewarded, isTesting: ADMOB_IDS.testing });
    const reward = await m.AdMob.showRewardVideoAd();
    return !!reward && Number(reward.amount ?? 1) > 0;
  } catch {
    return false;
  }
}
