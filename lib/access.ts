import { prisma } from "@/lib/prisma";
import { adminFor } from "@/lib/admin";
import { CLUB_STAFF_SELECT, clubHas } from "@/lib/club-roles";
import { adminOf } from "@/lib/tournament-admin";

/**
 * Who may make posters:
 *  - a team's posters: its captain/owner and its own players, the club's staff, and the organiser
 *    of a tournament the team is entered in;
 *  - tournament, match and format posters: the tournament organiser (and club staff running it);
 *  - super admins: everything.
 */

export async function isSuperAdmin(userId: string | null | undefined) {
  return !!(await adminFor(userId));
}

/** Standalone team (/squads/[id]) */
export async function canTeamPoster(userId: string | null | undefined, teamId: string): Promise<boolean> {
  if (!userId) return false;
  const t = await prisma.team.findUnique({
    where: { id: teamId },
    select: {
      ownerId: true,
      players: { where: { userId }, select: { id: true }, take: 1 },
      club: { select: CLUB_STAFF_SELECT },
      entries: { select: { tournament: { select: { organizerId: true, club: { select: CLUB_STAFF_SELECT } } } } },
    },
  });
  if (!t) return false;
  if (t.ownerId === userId || t.players.length > 0) return true;
  if (clubHas(t.club, userId, "EDIT_CLUB", "MEMBERS", "TOURNAMENTS")) return true;
  if (t.entries.some((e) => adminOf(userId, e.tournament))) return true;
  return isSuperAdmin(userId);
}

/** Team entered in a tournament (/teams/[id]) */
export async function canEntryPoster(userId: string | null | undefined, entryId: string): Promise<boolean> {
  if (!userId) return false;
  const e = await prisma.tournamentTeam.findUnique({
    where: { id: entryId },
    select: {
      captainId: true,
      squad: { where: { userId }, select: { id: true }, take: 1 },
      team: { select: { ownerId: true } },
      tournament: { select: { organizerId: true, club: { select: CLUB_STAFF_SELECT } } },
    },
  });
  if (!e) return false;
  if (e.captainId === userId || e.squad.length > 0 || e.team?.ownerId === userId) return true;
  if (adminOf(userId, e.tournament)) return true;
  return isSuperAdmin(userId);
}

/** Tournament organiser (or a super admin) */
export async function canTournamentPoster(userId: string | null | undefined, t: { organizerId: string; club?: { ownerId: string; members?: { userId: string | null; permissions: string[] }[] } | null }) {
  if (!userId) return false;
  return adminOf(userId, t) || isSuperAdmin(userId);
}

/**
 * Player of the Match poster: the tournament organiser for tournament matches,
 * the scorer for friendly matches, and super admins.
 */
export async function canAwardPoster(userId: string | null | undefined, liveMatchId: string): Promise<boolean> {
  if (!userId) return false;
  const m = await prisma.liveMatch.findUnique({ where: { id: liveMatchId }, select: { scorerId: true, tournament: { select: { organizerId: true, club: { select: CLUB_STAFF_SELECT } } } } });
  if (!m) return false;
  if (m.tournament ? adminOf(userId, m.tournament) : m.scorerId === userId) return true;
  return isSuperAdmin(userId);
}
