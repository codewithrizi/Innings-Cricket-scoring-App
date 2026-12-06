import { prisma } from "@/lib/prisma";
import { FREE_TRIALS, NO_PLAN, ONE_TIME, PASS_SIZE, PRO_PLUS_MATCHES, SUBS, type Plan } from "@/lib/billing-products";

/**
 * Purchases are checked on the server with RevenueCat's REST API (secret key), never trusted from the phone.
 * RevenueCat in turn verifies every purchase token with Google Play.
 */
const RC_SECRET = process.env.REVENUECAT_SECRET_KEY || "";
/** Re-check purchases at most this often on their own (a purchase or the webhook checks at once) */
const RECHECK_MS = 6 * 60 * 60 * 1000;
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

interface RcTxn {
  id?: string;
  store_transaction_id?: string;
}
interface RcSub {
  expires_date?: string | null;
  refunded_at?: string | null;
}
interface RcSubscriber {
  subscriptions?: Record<string, RcSub>;
  non_subscriptions?: Record<string, RcTxn[]>;
}

async function fetchSubscriber(userId: string): Promise<RcSubscriber | null> {
  if (!RC_SECRET) return null;
  try {
    const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
      headers: { Authorization: `Bearer ${RC_SECRET}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { subscriber?: RcSubscriber };
    return j.subscriber ?? null;
  } catch {
    return null;
  }
}

/** Latest expiry among the subscription's base plans ("innings_pro:monthly", "innings_pro:yearly"…) */
function expiryOf(subs: Record<string, RcSub>, subId: string): Date | null {
  let best: Date | null = null;
  for (const [key, s] of Object.entries(subs)) {
    if (key !== subId && !key.startsWith(`${subId}:`)) continue;
    if (s.refunded_at || !s.expires_date) continue;
    const d = new Date(s.expires_date);
    if (!best || d > best) best = d;
  }
  return best;
}

/**
 * Pull the user's purchases from RevenueCat into our tables.
 * One-time products are credited once each (store transaction id is unique).
 * New passes are attached to `tournamentId` when the purchase was made from one of its matches.
 */
export async function syncPurchases(userId: string, tournamentId?: string | null): Promise<boolean> {
  const sub = await fetchSubscriber(userId);
  if (!sub) return false;
  const subs = sub.subscriptions ?? {};
  const proUntil = expiryOf(subs, SUBS.proMonthly.sub);
  const proPlusUntil = expiryOf(subs, SUBS.proPlusYearly.sub);
  await prisma.user.update({ where: { id: userId }, data: { proUntil, proPlusUntil, planCheckedAt: new Date() } });

  for (const [productId, txns] of Object.entries(sub.non_subscriptions ?? {})) {
    if (!Object.values(ONE_TIME).includes(productId as never)) continue;
    for (const t of txns ?? []) {
      const txnId = t.store_transaction_id || t.id;
      if (!txnId) continue;
      try {
        await prisma.$transaction(async (tx) => {
          const p = await tx.purchase.create({ data: { userId, txnId, productId } });
          if (productId === ONE_TIME.match) {
            await tx.user.update({ where: { id: userId }, data: { goLiveCredits: { increment: 1 } } });
          } else if (PASS_SIZE[productId]) {
            await tx.goLivePass.create({ data: { userId, size: PASS_SIZE[productId], purchaseId: p.id, tournamentId: tournamentId || null } });
          }
        });
      } catch {
        /* already credited (unique txnId) */
      }
    }
  }
  return true;
}

async function trialsUsed(userId: string, deviceId?: string | null): Promise<number> {
  const or: object[] = [{ userId }];
  if (deviceId) or.push({ deviceId });
  return prisma.goLiveUse.count({ where: { source: "TRIAL", OR: or } });
}

async function proPlusUsed(userId: string, until: Date): Promise<number> {
  return prisma.goLiveUse.count({ where: { userId, source: "PRO_PLUS", createdAt: { gte: new Date(until.getTime() - YEAR_MS) } } });
}

/** The user's plan, re-checked with RevenueCat when the saved copy is old. */
export async function planFor(userId: string, opts: { deviceId?: string | null; refresh?: boolean } = {}): Promise<Plan> {
  let u = await prisma.user.findUnique({ where: { id: userId }, select: { proUntil: true, proPlusUntil: true, goLiveCredits: true, planCheckedAt: true } });
  if (!u) return NO_PLAN;
  const stale = !u.planCheckedAt || Date.now() - u.planCheckedAt.getTime() > RECHECK_MS;
  if (opts.refresh || stale) {
    if (await syncPurchases(userId)) {
      u = (await prisma.user.findUnique({ where: { id: userId }, select: { proUntil: true, proPlusUntil: true, goLiveCredits: true, planCheckedAt: true } }))!;
    }
  }
  const now = new Date();
  const proPlus = !!u.proPlusUntil && u.proPlusUntil > now;
  const pro = proPlus || (!!u.proUntil && u.proUntil > now);
  const until = [u.proUntil, u.proPlusUntil].filter((d): d is Date => !!d && d > now).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  return {
    signedIn: true,
    uid: userId,
    pro,
    proPlus,
    until: until?.toISOString() ?? null,
    goLiveCredits: u.goLiveCredits,
    trialsLeft: Math.max(0, FREE_TRIALS - (await trialsUsed(userId, opts.deviceId))),
    proPlusLeft: proPlus ? Math.max(0, PRO_PLUS_MATCHES - (await proPlusUsed(userId, u.proPlusUntil!))) : 0,
  };
}

/** Matches left on the user's pass for this tournament (or an unused pass that can be attached to it) */
export async function passLeft(userId: string, tournamentId: string | null): Promise<number> {
  if (!tournamentId) return 0;
  const passes = await prisma.goLivePass.findMany({ where: { userId, OR: [{ tournamentId }, { tournamentId: null }] }, select: { size: true, used: true, tournamentId: true } });
  const own = passes.filter((p) => p.tournamentId === tournamentId).reduce((n, p) => n + (p.size - p.used), 0);
  if (own > 0) return own;
  // A pass not attached yet: it attaches to the first tournament it's used on
  return passes.filter((p) => !p.tournamentId).reduce((m, p) => Math.max(m, p.size - p.used), 0);
}

export type UnlockSource = "TRIAL" | "CREDIT" | "PASS" | "PRO_PLUS";

/**
 * Spend one Go Live unlock on this match. Returns an error message, or null when the match is unlocked.
 * Each match is charged once: a second unlock of the same match is refused by the unique liveMatchId.
 */
export async function spendUnlock(userId: string, match: { id: string; tournamentId: string | null }, source: UnlockSource, deviceId?: string | null): Promise<string | null> {
  const done = await prisma.goLiveUse.findUnique({ where: { liveMatchId: match.id } });
  if (done) {
    await prisma.liveMatch.update({ where: { id: match.id }, data: { overlayUnlocked: true } });
    return null;
  }
  try {
    await prisma.$transaction(async (tx) => {
      if (source === "TRIAL") {
        const or: object[] = [{ userId }];
        if (deviceId) or.push({ deviceId });
        const used = await tx.goLiveUse.count({ where: { source: "TRIAL", OR: or } });
        if (used >= FREE_TRIALS) throw new Error("Your 5 free Go Live matches are used. Buy a match token, a tournament pass or Pro Plus to keep going.");
      } else if (source === "CREDIT") {
        const r = await tx.user.updateMany({ where: { id: userId, goLiveCredits: { gt: 0 } }, data: { goLiveCredits: { decrement: 1 } } });
        if (r.count === 0) throw new Error("You have no match tokens left.");
      } else if (source === "PASS") {
        if (!match.tournamentId) throw new Error("Passes are for matches of a tournament or series.");
        const own = await tx.goLivePass.findFirst({ where: { userId, tournamentId: match.tournamentId }, orderBy: { createdAt: "asc" }, select: { id: true, size: true, used: true } });
        let pass = own && own.used < own.size ? own : null;
        if (!pass) {
          const loose = await tx.goLivePass.findFirst({ where: { userId, tournamentId: null }, orderBy: { size: "desc" }, select: { id: true, size: true, used: true } });
          if (loose) {
            await tx.goLivePass.update({ where: { id: loose.id }, data: { tournamentId: match.tournamentId } });
            pass = loose;
          }
        }
        if (!pass) throw new Error(own ? "This tournament's pass is used up. Buy match tokens or a bigger pass." : "You have no pass for this tournament.");
        const r = await tx.goLivePass.updateMany({ where: { id: pass.id, used: { lt: pass.size } }, data: { used: { increment: 1 } } });
        if (r.count === 0) throw new Error("This tournament's pass is used up.");
      } else {
        const u = await tx.user.findUnique({ where: { id: userId }, select: { proPlusUntil: true } });
        if (!u?.proPlusUntil || u.proPlusUntil <= new Date()) throw new Error("Pro Plus is not active on this account.");
        const used = await tx.goLiveUse.count({ where: { userId, source: "PRO_PLUS", createdAt: { gte: new Date(u.proPlusUntil.getTime() - YEAR_MS) } } });
        if (used >= PRO_PLUS_MATCHES) throw new Error("Your 200 Pro Plus matches for this year are used.");
      }
      await tx.goLiveUse.create({ data: { userId, liveMatchId: match.id, source, deviceId: deviceId || null } });
      await tx.liveMatch.update({ where: { id: match.id }, data: { overlayUnlocked: true } });
    });
    return null;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    // Two phones unlocking the same match at once: the unique key stops the second charge
    if (/Unique constraint|P2002/i.test(msg)) return null;
    return msg || "Couldn't unlock. Try again.";
  }
}
