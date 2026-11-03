import { prisma } from "@/lib/prisma";
import { teamRecord, type RecordEntry, type TeamRecord } from "@/lib/team-record";

/** Record of a standalone team (Team ID) over all its tournament and series entries. */
export async function getTeamRecord(teamId: string): Promise<TeamRecord> {
  const entries = await prisma.tournamentTeam.findMany({
    where: { teamId, registrationStatus: "APPROVED" },
    select: { id: true, tournament: { select: { id: true, title: true, status: true, seriesType: true, seriesLength: true, createdAt: true } } },
    take: 100,
  });
  if (entries.length === 0) return teamRecord([]);
  const tIds = [...new Set(entries.map((e) => e.tournament.id))];
  const [matches, teams] = await Promise.all([
    prisma.match.findMany({ where: { tournamentId: { in: tIds } }, select: { tournamentId: true, stage: true, status: true, resultType: true, winnerTeamId: true, homeTeamId: true, awayTeamId: true } }),
    prisma.tournamentTeam.findMany({ where: { tournamentId: { in: tIds }, registrationStatus: "APPROVED" }, orderBy: { seed: "asc" }, select: { id: true, name: true, tournamentId: true } }),
  ]);
  const rows: RecordEntry[] = entries.map((e) => ({
    entryId: e.id,
    tournament: e.tournament,
    teams: teams.filter((t) => t.tournamentId === e.tournament.id).map((t) => ({ id: t.id, name: t.name })),
    matches: matches.filter((m) => m.tournamentId === e.tournament.id),
  }));
  return teamRecord(rows);
}
