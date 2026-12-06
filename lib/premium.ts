"use client";

import { useEffect, useState } from "react";
import { adsActive, showRewarded } from "@/lib/ads";
import { isPro } from "@/lib/plan";

/** Templates that never need a video. Everything else is premium once ads are switched on. */
export const FREE_TEMPLATES: Record<"squad" | "match" | "tournament" | "format" | "award", string[]> = {
  award: ["a-gold", "a-stadium"],
  squad: ["board", "spotlight"],
  match: ["m-faceoff", "m-classic"],
  tournament: ["t-floodlit", "t-gold"],
  format: ["schedule"],
};

/**
 * Premium poster templates: one rewarded video unlocks the chosen template for one export.
 * While ads are off (first month), and for Pro / Pro Plus members, everything is free.
 */
export function usePremium(kind: keyof typeof FREE_TEMPLATES, tpl: string) {
  const [on, setOn] = useState(false);
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [watching, setWatching] = useState(false);
  useEffect(() => {
    void Promise.all([adsActive(), isPro()]).then(([ads, pro]) => setOn(ads && !pro));
  }, []);
  const isPremium = (id: string) => on && !FREE_TEMPLATES[kind].includes(id);
  const locked = isPremium(tpl) && !unlocked.has(tpl);
  async function unlock(): Promise<boolean> {
    setWatching(true);
    const ok = await showRewarded();
    setWatching(false);
    if (ok) setUnlocked((u) => new Set(u).add(tpl));
    return ok;
  }
  /** Call after a share/save: the unlock was for one export */
  function used() {
    if (!isPremium(tpl)) return;
    setUnlocked((u) => {
      const n = new Set(u);
      n.delete(tpl);
      return n;
    });
  }
  return { isPremium, locked, unlock, used, watching };
}
