import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Profile + career stats for the native app's home and profile screens. */
export async function GET() {
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const u = await prisma.user.findUnique({
    where: { id: me.id },
    select: { id: true, name: true, playerCode: true, playingRole: true, photoUrl: true, image: true, city: true, stats: true },
  });
  if (!u) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { stats, photoUrl, image, ...rest } = u;
  return NextResponse.json({ ...rest, photo: photoUrl ?? image ?? null, stats }, { headers: { "Cache-Control": "no-store" } });
}
