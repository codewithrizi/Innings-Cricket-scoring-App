import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { canEntryPoster, canTeamPoster } from "@/lib/access";
import { SPECIALITY_LABEL } from "@/lib/player-labels";

export const dynamic = "force-dynamic";

const ORDER: Record<string, number> = { TEAM_CAPTAIN: 0, VICE_CAPTAIN: 1 };

/** Squad poster data (?kind=team&id= for a permanent team, ?kind=entry&id= for a tournament team). Same rules as the website. */
export async function GET(req: Request) {
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  const q = new URL(req.url).searchParams;
  const id = q.get("id") ?? "";
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (q.get("kind") === "entry") {
    if (!(await canEntryPoster(me.id, id))) return NextResponse.json({ error: "Only the captain, vice-captain or organiser can make this poster." }, { status: 403 });
    const team = await prisma.tournamentTeam.findUnique({ where: { id }, include: { tournament: { select: { title: true, city: true } }, squad: { where: { isActive: true }, orderBy: { joinedAt: "asc" }, include: { user: { select: { photoUrl: true, image: true, photoCutUrl: true } } } } } });
    if (!team) return NextResponse.json({ error: "Team not found." }, { status: 404 });
    const players = [...team.squad]
      .sort((a, b) => (ORDER[a.role] ?? 9) - (ORDER[b.role] ?? 9))
      .map((p) => {
        const captain = p.role === "TEAM_CAPTAIN" || (!!p.userId && p.userId === team.captainId);
        const tag = [captain ? "C" : p.role === "VICE_CAPTAIN" ? "VC" : null, p.speciality === "WICKET_KEEPER" ? "WK" : null].filter(Boolean).join(", ") || null;
        return { name: p.displayName, tag, captain, role: SPECIALITY_LABEL[p.speciality], photo: p.user ? p.user.photoUrl ?? p.user.image ?? p.photoUrl : p.photoUrl, cut: p.user ? p.user.photoCutUrl : p.photoCutUrl };
      });
    return NextResponse.json({ team: team.name, short: team.shortName, color: team.primaryColor, event: team.tournament.title, city: team.tournament.city, logo: team.logoUrl, players });
  }
  if (!(await canTeamPoster(me.id, id))) return NextResponse.json({ error: "Only the team captain can make this poster." }, { status: 403 });
  const team = await prisma.team.findUnique({ where: { id }, include: { club: { select: { name: true } }, players: { orderBy: { joinedAt: "asc" }, include: { user: { select: { photoUrl: true, image: true, photoCutUrl: true } } } } } });
  if (!team) return NextResponse.json({ error: "Team not found." }, { status: 404 });
  const players = team.players
    .map((p) => {
      const captain = !!p.userId && p.userId === team.ownerId;
      const tag = [captain ? "C" : null, p.speciality === "WICKET_KEEPER" ? "WK" : null].filter(Boolean).join(", ") || null;
      return { name: p.displayName, tag, captain, role: SPECIALITY_LABEL[p.speciality], photo: p.user ? p.user.photoUrl ?? p.user.image ?? p.photoUrl : p.photoUrl, cut: p.user ? p.user.photoCutUrl : p.photoCutUrl };
    })
    .sort((a, b) => Number(b.captain) - Number(a.captain));
  return NextResponse.json({ team: team.name, short: team.shortName, color: team.primaryColor, event: team.club?.name ?? null, city: team.city, logo: team.logoUrl, players });
}
