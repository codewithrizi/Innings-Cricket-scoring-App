import { NextResponse } from "next/server";
import { hasDatabase } from "@/lib/prisma";
import { currentOverlayMatch } from "@/lib/stream-current";

export const dynamic = "force-dynamic";

/** Which match the fixed scoreboard link should show now. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!hasDatabase || !/^[a-z0-9]{16,40}$/.test(key)) return NextResponse.json({ matchId: null }, { status: 404 });
  const matchId = await currentOverlayMatch(key);
  return NextResponse.json({ matchId }, { headers: { "Cache-Control": "no-store" } });
}
