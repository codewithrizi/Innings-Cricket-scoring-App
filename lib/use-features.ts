"use client";

import { useEffect, useState } from "react";
import { DEFAULT_FLAGS, type FeatureFlags } from "@/lib/features";

let loaded: { flags: FeatureFlags; at: number } | null = null;
let pending: Promise<FeatureFlags> | null = null;

/** Fetch the switches (shared by every component, refreshed after a minute). */
export function loadFlags(): Promise<FeatureFlags> {
  if (loaded && Date.now() - loaded.at < 60_000) return Promise.resolve(loaded.flags);
  if (!pending)
    pending = fetch("/api/features", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : DEFAULT_FLAGS))
      .then((f: FeatureFlags) => {
        const flags = { ...DEFAULT_FLAGS, ...f };
        loaded = { flags, at: Date.now() };
        return flags;
      })
      .catch(() => loaded?.flags ?? DEFAULT_FLAGS)
      .finally(() => {
        pending = null;
      });
  return pending;
}

/** null until loaded, so switched-off things never flash on screen. */
export function useFeatures(): FeatureFlags | null {
  const [f, setF] = useState<FeatureFlags | null>(loaded?.flags ?? null);
  useEffect(() => {
    let live = true;
    void loadFlags().then((x) => live && setF(x));
    return () => {
      live = false;
    };
  }, []);
  return f;
}
