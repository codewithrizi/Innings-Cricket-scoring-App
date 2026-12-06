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

/** Pro / Pro Plus members see no banners or full-screen ads (videos they choose to watch still work). */
async function adFree(): Promise<boolean> {
  try {
    const { isPro } = await import("@/lib/plan");
    return await isPro();
  } catch {
    return false;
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

/**
 * The banner sits at the bottom of the screen (BOTTOM_CENTER, no margin), and the page moves
 * its own content up by the banner's height through the CSS variable --ad-h.
 *
 * It used to be placed mid-screen with TOP_CENTER + a margin measured from the page. The plugin
 * ignores or misplaces that margin on Android 15/16 and with newer WebViews (capacitor-community/admob
 * #390, #468), so matched banners never showed: AdMob counted requests and matches but 0 impressions.
 * Bottom-anchored with no margin is the plugin's standard, best-tested placement on every version.
 */
let bannerOwner: string | null = null;
/** Owner whose banner is already on screen, so the same request is never sent twice. */
let bannerShownFor: string | null = null;
let bannerListeners = false;
/** Typical adaptive banner height on phones, used until the plugin reports the real one. */
const BANNER_GUESS = 56;

function setAdHeight(px: number): void {
  try {
    document.documentElement.style.setProperty("--ad-h", `${Math.max(0, Math.round(px))}px`);
  } catch {
    /* ignore */
  }
}

async function watchBanner(m: typeof import("@capacitor-community/admob")): Promise<void> {
  if (bannerListeners) return;
  bannerListeners = true;
  try {
    const { reportClientError } = await import("@/lib/report-error");
    // Heights come in dp, which equal CSS px in the app's WebView.
    await m.AdMob.addListener(m.BannerAdPluginEvents.SizeChanged, (size: { height?: number }) => {
      if (bannerOwner) setAdHeight(size?.height ?? 0);
    });
    await m.AdMob.addListener(m.BannerAdPluginEvents.Loaded, () => {
      if (!bannerOwner) return;
      const now = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ad-h")) || 0;
      if (now === 0) setAdHeight(BANNER_GUESS);
    });
    await m.AdMob.addListener(m.BannerAdPluginEvents.FailedToLoad, (e: { code?: number; message?: string }) => {
      bannerShownFor = null; // let the next screen try again
      setAdHeight(0);
      reportClientError(new Error(`AdMob banner failed to load: code ${e?.code ?? "?"} ${e?.message ?? ""}`.trim()), "ads");
    });
  } catch {
    /* listeners help the layout and diagnostics, never block the ad */
  }
}

/** Show the bottom banner for this screen (one banner at a time). */
export async function showBanner(owner = "default"): Promise<boolean> {
  bannerOwner = owner;
  if (bannerShownFor === owner) return true;
  try {
    if (await adFree()) return false;
    const m = await admob();
    if (!m) return false;
    await watchBanner(m);
    bannerShownFor = owner;
    await m.AdMob.showBanner({
      adId: ADMOB_IDS.banner,
      adSize: m.BannerAdSize.ADAPTIVE_BANNER,
      position: m.BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: ADMOB_IDS.testing,
    });
    return true;
  } catch (err) {
    bannerShownFor = null;
    setAdHeight(0);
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
  bannerShownFor = null;
  setAdHeight(0);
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
    if (await adFree()) return false;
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
