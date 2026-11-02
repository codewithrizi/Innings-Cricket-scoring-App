import { prisma } from "@/lib/prisma";
import { computeTournamentStats, type TournamentStats } from "@/lib/tournament-stats";

export type PlayerLinks = Record<string, { code: string | null; photo: string | null }>;

/** Stats for one tournament, from every scored match (live ones included; fantasy counts finished matches only). */
export async function getTournamentStats(tournamentId: string): Promise<{ stats: TournamentStats; links: PlayerLinks }> {
  const rows = await prisma.liveMatch.findMany({
    where: { tournamentId, status: { not: "RESET" } },
    select: { id: true, status: true, setup: true, events: true },
    orderBy: { startedAt: "asc" },
    take: 400,
  });
  const stats = computeTournamentStats(rows);
  const ids = [...new Set(stats.players.map((p) => p.userId).filter((x): x is string => !!x))];
  const links: PlayerLinks = {};
  if (ids.length) {
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, playerCode: true, photoUrl: true, image: true } });
    for (const u of users) links[u.id] = { code: u.playerCode, photo: u.photoUrl ?? u.image ?? null };
  }
  return { stats, links };
}
