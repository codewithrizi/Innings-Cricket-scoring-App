"use client";

import { useEffect, useState } from "react";
import { NO_PLAN, type Plan } from "@/lib/billing-products";

const DEVICE_KEY = "innings:device-id";
let loaded: { plan: Plan; at: number } | null = null;
let pending: Promise<Plan> | null = null;
const listeners = new Set<(p: Plan) => void>();

/** Random id kept on this phone, so the 5 free Go Live matches are per phone as well as per account. */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`).toLowerCase();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

function publish(plan: Plan): Plan {
  loaded = { plan, at: Date.now() };
  listeners.forEach((f) => f(plan));
  return plan;
}

/** The signed-in user's plan (shared by every screen, refreshed after a minute). */
export function loadPlan(force = false): Promise<Plan> {
  if (!force && loaded && Date.now() - loaded.at < 60_000) return Promise.resolve(loaded.plan);
  if (!pending)
    pending = fetch(`/api/plan?d=${encodeURIComponent(deviceId())}`, { cache: "no-store", credentials: "include" })
      .then((r) => (r.ok ? r.json() : NO_PLAN))
      .then((p: Plan) => publish({ ...NO_PLAN, ...p }))
      .catch(() => loaded?.plan ?? NO_PLAN)
      .finally(() => {
        pending = null;
      });
  return pending;
}

/** Ask the server to check purchases with RevenueCat now (after buying or restoring). */
export async function refreshPlan(tournamentId?: string | null): Promise<Plan> {
  try {
    const r = await fetch(`/api/plan?d=${encodeURIComponent(deviceId())}`, {
      method: "POST",
      cache: "no-store",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tournamentId: tournamentId ?? null }),
    });
    if (r.ok) return publish({ ...NO_PLAN, ...((await r.json()) as Plan) });
  } catch {
    /* offline: keep what we had */
  }
  return loaded?.plan ?? NO_PLAN;
}

/** True when the user has Pro or Pro Plus (no ads, all posters). Never throws. */
export async function isPro(): Promise<boolean> {
  try {
    return (await loadPlan()).pro;
  } catch {
    return false;
  }
}

/** null until loaded. Updates on every screen when a purchase goes through. */
export function usePlan(): Plan | null {
  const [p, setP] = useState<Plan | null>(loaded?.plan ?? null);
  useEffect(() => {
    let live = true;
    const on = (x: Plan) => live && setP(x);
    listeners.add(on);
    void loadPlan().then(on);
    return () => {
      live = false;
      listeners.delete(on);
    };
  }, []);
  return p;
}
