import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** My teams (permanent teams I own or play for) and my tournament entries. */
export async function GET() {
  if (!hasDatabase) return NextResponse.json({ teams: [], entries: [] });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ signedIn: false, teams: [], entries: [] });
  const [teams, entries] = await Promise.all([
    prisma.team.findMany({
      where: { OR: [{ ownerId: user.id }, { players: { some: { userId: user.id } } }] },
      orderBy: { updatedAt: "desc" },
      select: { id: true, code: true, name: true, shortName: true, logoUrl: true, primaryColor: true, ownerId: true, city: true, _count: { select: { players: true } } },
    }),
    prisma.tournamentTeam.findMany({
      where: { OR: [{ captainId: user.id }, { squad: { some: { userId: user.id } } }] },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, shortName: true, logoUrl: true, primaryColor: true, registrationStatus: true, captainId: true, tournament: { select: { id: true, title: true } } },
    }),
  ]);
  return NextResponse.json({ signedIn: true, me: user.id, teams, entries }, { headers: { "Cache-Control": "no-store" } });
}
