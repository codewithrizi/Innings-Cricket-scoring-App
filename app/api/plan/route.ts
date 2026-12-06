import { NextResponse } from "next/server";
import { hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { planFor, syncPurchases } from "@/lib/billing-server";
import { NO_PLAN } from "@/lib/billing-products";

export const dynamic = "force-dynamic";

function deviceOf(req: Request): string | null {
  const d = new URL(req.url).searchParams.get("d") || req.headers.get("x-device-id");
  return d && /^[a-z0-9-]{8,64}$/i.test(d) ? d : null;
}

/** The signed-in user's plan (Pro, Pro Plus, Go Live tokens, free trials left). */
export async function GET(req: Request) {
  if (!hasDatabase) return NextResponse.json(NO_PLAN);
  const me = await getSessionUser();
  if (!me) return NextResponse.json(NO_PLAN, { headers: { "Cache-Control": "no-store" } });
  return NextResponse.json(await planFor(me.id, { deviceId: deviceOf(req) }), { headers: { "Cache-Control": "no-store" } });
}

/** Called by the app right after a purchase or "Restore purchases": checks with RevenueCat now. */
export async function POST(req: Request) {
  if (!hasDatabase) return NextResponse.json(NO_PLAN);
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  let body: { tournamentId?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    /* empty body is fine */
  }
  const tournamentId = typeof body.tournamentId === "string" && body.tournamentId.length < 64 ? body.tournamentId : null;
  await syncPurchases(me.id, tournamentId);
  return NextResponse.json(await planFor(me.id, { deviceId: deviceOf(req) }), { headers: { "Cache-Control": "no-store" } });
}
