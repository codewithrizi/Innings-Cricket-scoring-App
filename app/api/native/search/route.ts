import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Search tournaments, teams, clubs, matches and players (same as the website's search). */
export async function GET(req: Request) {
  const term = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (!hasDatabase || term.length < 2) return NextResponse.json({ tournaments: [], entries: [], clubs: [], matches: [], teams: [], players: [] });
  const contains = { contains: term, mode: "insensitive" as const };
  const codeTerm = term.toUpperCase().replace(/\s/g, "");
  const [tournaments, entries, clubs, matches, teams, players] = await Promise.all([
    prisma.tournament.findMany({ where: { status: { not: "DRAFT" }, OR: [{ title: contains }, { city: contains }] }, take: 10, select: { id: true, title: true, city: true, _count: { select: { teams: true } } } }),
    prisma.tournamentTeam.findMany({ where: { name: contains, registrationStatus: "APPROVED" }, take: 10, select: { id: true, name: true, shortName: true, primaryColor: true, logoUrl: true, tournament: { select: { title: true } } } }),
    prisma.club.findMany({ where: { OR: [{ name: contains }, { city: contains }] }, take: 10, select: { id: true, name: true, city: true, logoUrl: true, primaryColor: true, _count: { select: { members: true } } } }),
    prisma.liveMatch.findMany({ where: { status: { not: "RESET" }, OR: [{ teamAName: contains }, { teamBName: contains }, { title: contains }] }, orderBy: { updatedAt: "desc" }, take: 6, select: { id: true, title: true, ballType: true, status: true, summary: true, updatedAt: true } }),
    prisma.team.findMany({ where: { OR: [{ name: contains }, { code: { contains: codeTerm } }, { city: contains }] }, take: 10, select: { id: true, code: true, name: true, shortName: true, city: true, logoUrl: true, primaryColor: true, _count: { select: { players: true } } } }),
    prisma.user.findMany({
      where: { playerCode: { not: null }, OR: [{ name: contains }, { playerCode: { contains: term.replace(/^@/, "").replace(/\s/g, ""), mode: "insensitive" } }] },
      take: 10,
      select: { playerCode: true, name: true, photoUrl: true, image: true, city: true, playingRole: true },
    }),
  ]);
  return NextResponse.json({ tournaments, entries, clubs, matches, teams, players: players.map((p) => ({ ...p, photo: p.photoUrl ?? p.image ?? null })) }, { headers: { "Cache-Control": "no-store" } });
}
