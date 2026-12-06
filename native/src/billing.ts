import Purchases, { PRODUCT_CATEGORY, type PurchasesStoreProduct } from "react-native-purchases";
import { api, currentSession } from "./api";
import { resetAdState } from "./ads";

/**
 * Google Play purchases through RevenueCat. The server checks every purchase with RevenueCat
 * (never trusts the phone) and credits it to the signed-in account.
 */
export const SUBS = { proMonthly: "innings_pro:monthly", proYearly: "innings_pro:yearly", proPlusYearly: "innings_pro_plus:yearly" } as const;
export const ONE_TIME = { match: "golive_match", pass30: "golive_pass_30", pass50: "golive_pass_50" } as const;
export type ProductKey = keyof typeof SUBS | keyof typeof ONE_TIME;

export interface Plan {
  signedIn: boolean;
  pro: boolean;
  proPlus: boolean;
  until: string | null;
  goLiveCredits: number;
  trialsLeft: number;
  proPlusLeft: number;
}

let configuredFor: string | null = null;

async function ready(): Promise<boolean> {
  const s = currentSession();
  if (!s) return false;
  if (configuredFor === s.user.id) return true;
  const cfg = await api<{ revenuecatKey: string | null }>("/api/native/config").catch(() => null);
  if (!cfg?.revenuecatKey) return false;
  if (!configuredFor) Purchases.configure({ apiKey: cfg.revenuecatKey, appUserID: s.user.id });
  else await Purchases.logIn(s.user.id);
  configuredFor = s.user.id;
  return true;
}

export async function loadProducts(): Promise<Partial<Record<ProductKey, PurchasesStoreProduct>>> {
  if (!(await ready())) return {};
  const out: Partial<Record<ProductKey, PurchasesStoreProduct>> = {};
  const subs = await Purchases.getProducts(["innings_pro", "innings_pro_plus"], PRODUCT_CATEGORY.SUBSCRIPTION).catch(() => []);
  for (const [k, id] of Object.entries(SUBS)) {
    const p = subs.find((x) => x.identifier === id);
    if (p) out[k as ProductKey] = p;
  }
  const one = await Purchases.getProducts(Object.values(ONE_TIME), PRODUCT_CATEGORY.NON_SUBSCRIPTION).catch(() => []);
  for (const [k, id] of Object.entries(ONE_TIME)) {
    const p = one.find((x) => x.identifier === id);
    if (p) out[k as ProductKey] = p;
  }
  return out;
}

export async function getPlan(): Promise<Plan | null> {
  return api<Plan>("/api/plan").catch(() => null);
}

async function refresh(tournamentId?: string | null): Promise<Plan | null> {
  resetAdState();
  return api<Plan>("/api/plan", { body: { tournamentId: tournamentId ?? null } }).catch(() => null);
}

export async function buy(product: PurchasesStoreProduct, tournamentId?: string | null): Promise<{ ok: boolean; cancelled?: boolean; error?: string; plan?: Plan | null }> {
  if (!(await ready())) return { ok: false, error: "Purchases aren't switched on yet. Try again later." };
  try {
    await Purchases.purchaseStoreProduct(product);
  } catch (e) {
    const err = e as { userCancelled?: boolean };
    if (err?.userCancelled) return { ok: false, cancelled: true };
    return { ok: false, error: "The purchase didn't go through. You were not charged." };
  }
  let plan = await refresh(tournamentId);
  for (let i = 0; i < 2 && plan && !plan.pro && product.identifier.startsWith("innings_pro"); i++) {
    await new Promise((r) => setTimeout(r, 2000));
    plan = await refresh(tournamentId);
  }
  return { ok: true, plan };
}

export async function restore(): Promise<Plan | null> {
  if (!(await ready())) return null;
  await Purchases.restorePurchases().catch(() => undefined);
  return refresh();
}

export const MANAGE_SUBS_URL = "https://play.google.com/store/account/subscriptions?package=com.codewithrizi.innings";
