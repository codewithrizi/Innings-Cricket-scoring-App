import { useEffect, useState } from "react";
import { View } from "react-native";
import Constants from "expo-constants";
import mobileAds, { AdEventType, BannerAd, BannerAdSize, InterstitialAd, RewardedAd, RewardedAdEventType, TestIds } from "react-native-google-mobile-ads";
import { api } from "./api";

/**
 * AdMob, switched by the "Ads" feature in the admin panel (same switch as the old app).
 * Pro members get no banners or full-screen ads; videos they choose to watch still play.
 */
const IDS = (Constants.expoConfig?.extra as { admob?: { banner: string; interstitial: string; rewarded: string } } | undefined)?.admob;
const UNITS = __DEV__ ? { banner: TestIds.ADAPTIVE_BANNER, interstitial: TestIds.INTERSTITIAL, rewarded: TestIds.REWARDED } : IDS ?? { banner: TestIds.ADAPTIVE_BANNER, interstitial: TestIds.INTERSTITIAL, rewarded: TestIds.REWARDED };

let flags: { at: number; ads: boolean; pro: boolean } | null = null;
let started = false;

async function state(): Promise<{ ads: boolean; pro: boolean }> {
  if (flags && Date.now() - flags.at < 60_000) return flags;
  const [f, p] = await Promise.all([api<{ ads?: boolean }>("/api/features").catch(() => ({ ads: false })), api<{ pro?: boolean }>("/api/plan").catch(() => ({ pro: false }))]);
  flags = { at: Date.now(), ads: !!f.ads, pro: !!p.pro };
  if (flags.ads && !started) {
    started = true;
    await mobileAds().initialize().catch(() => undefined);
  }
  return flags;
}

/** Forget the cached plan (after buying Pro). */
export function resetAdState() {
  flags = null;
}

/** Bottom banner (hidden for Pro and while ads are off). */
export function AdBanner() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void state().then((s) => live && setOn(s.ads && !s.pro));
    return () => {
      live = false;
    };
  }, []);
  if (!on) return null;
  return (
    <View style={{ alignItems: "center" }}>
      <BannerAd unitId={UNITS.banner} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} onAdFailedToLoad={() => setOn(false)} />
    </View>
  );
}

/** Full-screen ad at the innings break. Never blocks scoring: resolves when closed, failed or skipped. */
export async function showInningsBreakAd(): Promise<void> {
  const s = await state();
  if (!s.ads || s.pro) return;
  await new Promise<void>((resolve) => {
    const ad = InterstitialAd.createForAdRequest(UNITS.interstitial);
    const done = () => {
      offs.forEach((o) => o());
      resolve();
    };
    const offs = [ad.addAdEventListener(AdEventType.LOADED, () => void ad.show().catch(done)), ad.addAdEventListener(AdEventType.CLOSED, done), ad.addAdEventListener(AdEventType.ERROR, done)];
    ad.load();
    setTimeout(done, 12000);
  });
}

/** Rewarded video. True when the viewer earned the reward. */
export async function showRewarded(): Promise<boolean> {
  const s = await state();
  if (!s.ads) return false;
  return new Promise<boolean>((resolve) => {
    let earned = false;
    let settled = false;
    const ad = RewardedAd.createForAdRequest(UNITS.rewarded);
    const finish = (v: boolean) => {
      if (settled) return;
      settled = true;
      offs.forEach((o) => o());
      resolve(v);
    };
    const offs = [
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => void ad.show().catch(() => finish(false))),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => (earned = true)),
      ad.addAdEventListener(AdEventType.CLOSED, () => finish(earned)),
      ad.addAdEventListener(AdEventType.ERROR, () => finish(false)),
    ];
    ad.load();
    setTimeout(() => finish(earned), 60000);
  });
}

/** Whether rewarded videos can unlock things right now (ads switched on). */
export async function videosOn(): Promise<boolean> {
  return (await state()).ads;
}

/** Whether this user has Pro (no ads, all posters). */
export async function proOn(): Promise<boolean> {
  return (await state()).pro;
}
