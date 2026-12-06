import { NextResponse } from "next/server";
import { myQuickTeams, quickTeamByCode } from "@/app/quick-actions";
import { getOverlayInfo, redeemStreamToken, unlockWithAd, unlockWithPurchase } from "@/app/stream-actions";

/**
 * The bundled mobile app has no server actions of its own; it calls the same functions through here.
 * Only this fixed list can be called, and each one still checks the signed-in user itself.
 */
const ALLOWED: Record<string, (...args: never[]) => Promise<unknown>> = {
  myQuickTeams,
  quickTeamByCode,
  getOverlayInfo,
  redeemStreamToken,
  unlockWithAd,
  unlockWithPurchase,
};

export async function POST(req: Request) {
  let body: { name?: string; args?: unknown[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const fn = body.name && Object.prototype.hasOwnProperty.call(ALLOWED, body.name) ? ALLOWED[body.name] : null;
  if (!fn) return NextResponse.json({ error: "Unknown action" }, { status: 404 });
  const args = Array.isArray(body.args) ? body.args.slice(0, 4) : [];
  try {
    const result = await (fn as (...a: unknown[]) => Promise<unknown>)(...args);
    return NextResponse.json({ result: result ?? null });
  } catch {
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
