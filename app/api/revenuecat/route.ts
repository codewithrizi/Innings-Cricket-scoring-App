import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma, hasDatabase } from "@/lib/prisma";
import { syncPurchases } from "@/lib/billing-server";

export const dynamic = "force-dynamic";

/**
 * RevenueCat webhook (renewals, cancellations, refunds, expiry). Set in RevenueCat → Integrations → Webhooks:
 * URL https://innings.codewithrizi.online/api/revenuecat, Authorization header = REVENUECAT_WEBHOOK_AUTH.
 * The event itself is not trusted: it only tells us whose purchases to re-check with RevenueCat.
 */
export async function POST(req: Request) {
  const want = process.env.REVENUECAT_WEBHOOK_AUTH || "";
  const got = req.headers.get("authorization") || "";
  const ok = want.length > 0 && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasDatabase) return NextResponse.json({ ok: true });
  let body: { event?: { app_user_id?: string; original_app_user_id?: string; aliases?: string[] } } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const e = body.event ?? {};
  const ids = [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])].filter((x): x is string => typeof x === "string" && !x.startsWith("$RCAnonymousID"));
  for (const id of new Set(ids)) {
    const u = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (u) await syncPurchases(u.id);
  }
  return NextResponse.json({ ok: true });
}
