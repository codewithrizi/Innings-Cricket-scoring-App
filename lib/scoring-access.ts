import { CLUB_STAFF_SELECT, clubHas } from "@/lib/club-roles";
import { prisma } from "@/lib/prisma";
import { isViceCaptain } from "@/lib/team-leaders";

/**
 * Who may score a tournament fixture:
 *  - the tournament admin
 *  - either team's captain or vice-captain
 *  - squad members the captain gave scoring access to (one by one, or the whole squad)
 */
export async function scoringTeamIds(userId: string | null | undefined, tournamentId: string): Promise<{ isHead: boolean; teamIds: Set<string> }> {
  if (!userId) return { isHead: false, teamIds: new Set() };
  const [t, teams] = await Promise.all([
    prisma.tournament.findUnique({ where: { id: tournamentId }, select: { organizerId: true, club: { select: CLUB_STAFF_SELECT } } }),
    prisma.tournamentTeam.findMany({
      where: {
        tournamentId,
        OR: [
          { captainId: userId },
          { squad: { some: { userId, isActive: true, OR: [{ role: "VICE_CAPTAIN" }, { canScore: true }, { team: { squadCanScore: true } }] } } },
        ],
      },
      select: { id: true },
    }),
  ]);
  return { isHead: t?.organizerId === userId || clubHas(t?.club, userId, "SCORE", "TOURNAMENTS"), teamIds: new Set(teams.map((x) => x.id)) };
}

export async function canScoreFixture(userId: string | null | undefined, fixture: { tournamentId: string | null; homeTeamId: string | null; awayTeamId: string | null }): Promise<boolean> {
  if (!userId || !fixture.tournamentId) return false;
  const { isHead, teamIds } = await scoringTeamIds(userId, fixture.tournamentId);
  return isHead || (!!fixture.homeTeamId && teamIds.has(fixture.homeTeamId)) || (!!fixture.awayTeamId && teamIds.has(fixture.awayTeamId));
}

/** Captain or tournament admin. Only they pick the vice-captain. */
export async function canPickViceCaptain(userId: string | null | undefined, tournamentTeamId: string): Promise<boolean> {
  if (!userId) return false;
  const tm = await prisma.tournamentTeam.findUnique({ where: { id: tournamentTeamId }, select: { captainId: true, tournament: { select: { organizerId: true, club: { select: CLUB_STAFF_SELECT } } } } });
  return !!tm && (tm.captainId === userId || tm.tournament.organizerId === userId || clubHas(tm.tournament.club, userId, "TOURNAMENTS"));
}

/** Captain, vice-captain or the tournament admin may change who can score. */
export async function canManageScorers(userId: string | null | undefined, tournamentTeamId: string): Promise<boolean> {
  if (!userId) return false;
  if (await canPickViceCaptain(userId, tournamentTeamId)) return true;
  return isViceCaptain(userId, tournamentTeamId);
}
