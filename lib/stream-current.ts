import { prisma } from "@/lib/prisma";
import { overlayLocked } from "@/lib/settings";

/**
 * The match a user's fixed scoreboard link shows right now (live matches first, newest first):
 * any unlocked match they score or unlocked with a code, any match of a team they captain / own,
 * or of a tournament they organise. Whoever scores or unlocks it does not matter.
 */
export async function currentOverlayMatch(userKey: string): Promise<string | null> {
  const u = await prisma.user.findUnique({ where: { overlayKey: userKey }, select: { id: true } });
  if (!u) return null;
  const tokens = await prisma.streamToken.findMany({ where: { redeemedById: u.id }, select: { liveMatchId: true, tournamentId: true }, take: 200, orderBy: { redeemedAt: "desc" } });
  const matchIds = tokens.map((t) => t.liveMatchId).filter(Boolean) as string[];
  const eventIds = tokens.map((t) => t.tournamentId).filter(Boolean) as string[];
  // Matches of teams this user captains or owns, and of tournaments they run
  const [teams, events, squad] = await Promise.all([
    prisma.tournamentTeam.findMany({ where: { OR: [{ captainId: u.id }, { team: { ownerId: u.id } }, { squad: { some: { userId: u.id, isActive: true, canStream: true } } }] }, select: { id: true }, take: 300 }),
    prisma.tournament.findMany({ where: { organizerId: u.id }, select: { id: true }, take: 100 }),
    // Players of the teams this user owns (so a quick match scored by one of them shows too)
    prisma.teamPlayer.findMany({ where: { team: { ownerId: u.id }, userId: { not: null } }, select: { userId: true }, take: 500 }),
  ]);
  const squadIds = [...new Set(squad.map((p) => p.userId!).filter((id) => id !== u.id))];
  const teamIds = teams.map((t) => t.id);
  const fixtures = teamIds.length
    ? await prisma.match.findMany({ where: { OR: [{ homeTeamId: { in: teamIds } }, { awayTeamId: { in: teamIds } }] }, select: { id: true }, take: 500, orderBy: { createdAt: "desc" } })
    : [];
  const fixtureIds = fixtures.map((f) => f.id);
  const ownEvents = events.map((e) => e.id);
  const unlocked = (await overlayLocked()) ? { OR: [{ overlayUnlocked: true }, { tournament: { overlayUnlocked: true } }] } : {};
  const rows = await prisma.liveMatch.findMany({
    where: {
      status: { not: "RESET" },
      AND: [unlocked, { OR: [{ scorerId: u.id }, { id: { in: matchIds } }, { tournamentId: { in: [...eventIds, ...ownEvents] } }, { fixtureId: { in: fixtureIds } }, { scorerId: { in: squadIds } }] }],
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
    select: { id: true, status: true },
  });
  const live = rows.find((r) => r.status !== "COMPLETED");
  return (live ?? rows[0])?.id ?? null;
}
