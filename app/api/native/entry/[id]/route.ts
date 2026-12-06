import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { adminOf } from "@/lib/tournament-admin";
import { secureToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";

/** A team's entry in a tournament: squad with roles, status, who may manage it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  const user = await getSessionUser();
  const team = await prisma.tournamentTeam.findUnique({
    where: { id },
    include: {
      tournament: { select: { id: true, title: true, organizerId: true, club: { select: CLUB_STAFF_SELECT } } },
      captain: { select: { name: true } },
      squad: { where: { isActive: true }, orderBy: [{ role: "asc" }, { joinedAt: "asc" }] },
    },
  });
  if (!team) return NextResponse.json({ error: "Team not found." }, { status: 404 });
  const isCaptain = user?.id === team.captainId;
  const isViceCaptain = !!user && team.squad.some((p) => p.userId === user.id && p.role === "VICE_CAPTAIN");
  const isHead = adminOf(user?.id, team.tournament);
  const manage = isCaptain || isViceCaptain || isHead;
  if (manage) {
    const missing = team.squad.filter((p) => !p.userId && !p.inviteToken);
    await Promise.all(missing.map((p) => prisma.teamSquadMember.update({ where: { id: p.id }, data: { inviteToken: secureToken(12) } }).then((r) => (p.inviteToken = r.inviteToken)).catch(() => undefined)));
  }
  return NextResponse.json(
    {
      id: team.id,
      name: team.name,
      shortName: team.shortName,
      logoUrl: team.logoUrl,
      color: team.primaryColor,
      status: team.registrationStatus,
      captain: team.captain?.name ?? null,
      tournament: { id: team.tournament.id, title: team.tournament.title },
      isCaptain,
      isViceCaptain,
      isHead,
      canPickViceCaptain: isCaptain || isHead,
      squad: team.squad.map((p) => ({ id: p.id, name: p.displayName, role: p.role, userId: p.userId, photo: p.photoUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, inviteToken: manage && !p.userId ? p.inviteToken : null })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
