import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Tournaments list (?mine=1 for the ones you organise or captain in). Series live inside clubs. */
export async function GET(req: Request) {
  if (!hasDatabase) return NextResponse.json({ tournaments: [] });
  const user = await getSessionUser();
  const mine = new URL(req.url).searchParams.get("mine") === "1";
  const tournaments = await prisma.tournament.findMany({
    where: {
      seriesType: null,
      AND: [
        mine && user ? { OR: [{ organizerId: user.id }, { teams: { some: { captainId: user.id } } }] } : {},
        { OR: [{ status: { not: "DRAFT" } }, ...(user ? [{ organizerId: user.id }] : [])] },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { id: true, title: true, city: true, format: true, oversPerInnings: true, status: true, startDate: true, ballType: true, _count: { select: { teams: true } } },
  });
  return NextResponse.json({ tournaments, signedIn: !!user }, { headers: { "Cache-Control": "no-store" } });
}
