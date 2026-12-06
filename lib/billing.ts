"use client";

/**
 * Google Play Billing through RevenueCat's Capacitor plugin ("Purchases").
 * The plugin ships in the Android app from version 1.1.0; on older app versions and on the
 * website these calls report "update the app" instead of failing silently.
 *
 * The plugin is reached through Capacitor's bridge by name, so the website bundle doesn't need
 * the npm package (the release workflow adds it to the Android build).
 */
import { ONE_TIME, SUBS, type OneTimeKey, type Plan, type SubKey } from "@/lib/billing-products";
import { loadPlan, refreshPlan } from "@/lib/plan";

const API_KEY = process.env.NEXT_PUBLIC_REVENUECAT_ANDROID_KEY || "";

export interface StoreProduct {
  identifier: string;
  title?: string;
  priceString: string;
  price?: number;
  currencyCode?: string;
  [k: string]: unknown;
}

interface PurchasesPlugin {
  configure(o: { apiKey: string; appUserID?: string | null }): Promise<void>;
  logIn(o: { appUserID: string }): Promise<unknown>;
  getProducts(o: { productIdentifiers: string[]; type?: "SUBSCRIPTION" | "NON_SUBSCRIPTION" }): Promise<{ products: StoreProduct[] }>;
  purchaseStoreProduct(o: { product: StoreProduct }): Promise<unknown>;
  restorePurchases(): Promise<unknown>;
}

let plugin: PurchasesPlugin | null = null;
let configuredFor: string | null = null;

export type BillingState = "ok" | "web" | "update" | "signin" | "setup";

async function bridge(): Promise<{ p: PurchasesPlugin | null; state: BillingState }> {
  const { Capacitor, registerPlugin } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return { p: null, state: "web" };
  if (!Capacitor.isPluginAvailable("Purchases")) return { p: null, state: "update" };
  if (!API_KEY) return { p: null, state: "setup" };
  plugin ??= registerPlugin<PurchasesPlugin>("Purchases");
  return { p: plugin, state: "ok" };
}

/** Ready-to-use plugin, logged in as the signed-in account (purchases follow the account, not the phone). */
async function ready(): Promise<{ p: PurchasesPlugin | null; state: BillingState; plan: Plan }> {
  const plan = await loadPlan();
  const { p, state } = await bridge();
  if (!p) return { p, state, plan };
  if (!plan.uid) return { p: null, state: "signin", plan };
  if (!configuredFor) {
    await p.configure({ apiKey: API_KEY, appUserID: plan.uid });
    configuredFor = plan.uid;
  } else if (configuredFor !== plan.uid) {
    await p.logIn({ appUserID: plan.uid });
    configuredFor = plan.uid;
  }
  return { p, state, plan };
}

export function billingMessage(state: BillingState): string {
  switch (state) {
    case "web":
      return "Purchases are made in the Innings Android app.";
    case "update":
      return "Update Innings from the Play Store to buy inside the app.";
    case "signin":
      return "Sign in first, so the purchase stays on your account.";
    case "setup":
      return "Purchases are not switched on yet. Try again later.";
    default:
      return "";
  }
}

export type Prices = Partial<Record<SubKey | OneTimeKey, StoreProduct>>;

/** Products with the local price Google gives (Rs, ₹, $…). Empty when billing isn't available. */
export async function loadPrices(): Promise<{ prices: Prices; state: BillingState }> {
  try {
    const { p, state } = await ready();
    if (!p) return { prices: {}, state };
    const prices: Prices = {};
    const subs = await p.getProducts({ productIdentifiers: [SUBS.proMonthly.sub, SUBS.proPlusYearly.sub], type: "SUBSCRIPTION" }).catch(() => ({ products: [] as StoreProduct[] }));
    for (const [key, s] of Object.entries(SUBS) as [SubKey, (typeof SUBS)[SubKey]][]) {
      const hit = subs.products.find((x) => x.identifier === `${s.sub}:${s.plan}`);
      if (hit) prices[key] = hit;
    }
    const one = await p.getProducts({ productIdentifiers: Object.values(ONE_TIME), type: "NON_SUBSCRIPTION" }).catch(() => ({ products: [] as StoreProduct[] }));
    for (const [key, id] of Object.entries(ONE_TIME) as [OneTimeKey, string][]) {
      const hit = one.products.find((x) => x.identifier === id);
      if (hit) prices[key] = hit;
    }
    return { prices, state };
  } catch {
    return { prices: {}, state: "setup" };
  }
}

export interface BuyResult {
  ok: boolean;
  cancelled?: boolean;
  error?: string;
  plan?: Plan;
}

/**
 * Buy a product shown by loadPrices(). After Google confirms, the server checks the purchase with
 * RevenueCat and credits it; `tournamentId` attaches a newly bought pass to that tournament.
 */
export async function buy(product: StoreProduct | undefined, tournamentId?: string | null): Promise<BuyResult> {
  if (!product) return { ok: false, error: "This item isn't available right now." };
  let before = 0;
  try {
    const { p, state, plan } = await ready();
    if (!p) return { ok: false, error: billingMessage(state) };
    before = plan.goLiveCredits;
    await p.purchaseStoreProduct({ product });
  } catch (e) {
    const err = e as { code?: string | number; userCancelled?: boolean; message?: string };
    if (err?.userCancelled || String(err?.code) === "1" || /cancel/i.test(err?.message ?? "")) return { ok: false, cancelled: true };
    return { ok: false, error: "The purchase didn't go through. You were not charged." };
  }
  // Google has the payment; give the server a moment if RevenueCat hasn't seen it yet
  let plan = await refreshPlan(tournamentId);
  for (let i = 0; i < 2 && !credited(product.identifier, plan, before); i++) {
    await new Promise((r) => setTimeout(r, 2000));
    plan = await refreshPlan(tournamentId);
  }
  return { ok: true, plan };
}

function credited(id: string, plan: Plan, creditsBefore: number): boolean {
  if (id.startsWith(SUBS.proPlusYearly.sub)) return plan.proPlus;
  if (id.startsWith(SUBS.proMonthly.sub)) return plan.pro;
  if (id === ONE_TIME.match) return plan.goLiveCredits > creditsBefore;
  return true;
}

/** "Restore purchases": re-links Play purchases to this account and re-checks them. */
export async function restore(): Promise<BuyResult> {
  try {
    const { p, state } = await ready();
    if (!p) return { ok: false, error: billingMessage(state) };
    await p.restorePurchases();
    return { ok: true, plan: await refreshPlan() };
  } catch {
    return { ok: false, error: "Couldn't restore right now. Check your internet and try again." };
  }
}

/** Google Play's own page to cancel or change a subscription. */
export const MANAGE_SUBS_URL = "https://play.google.com/store/account/subscriptions?package=com.codewithrizi.innings";
