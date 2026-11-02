import { prisma } from "@/lib/prisma";
import { computePointsTable, knockoutBracket, playoffSeeds } from "@/lib/points-table";

/**
 * Put the qualifiers into the first knockout round (ICC cross-over: A1 v B2, B1 v A2;
 * a single league: 1 v 4, 2 v 3). With `onlyEmpty`, slots the admin already filled
 * by hand are left alone, so the club owner can always set the next round themselves.
 */
export async function seedPlayoffs(tournamentId: string, { onlyEmpty }: { onlyEmpty: boolean }): Promise<boolean> {
  const t = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      groups: { orderBy: { order: "asc" } },
      teams: { where: { registrationStatus: "APPROVED" } },
      matches: { include: { innings: { orderBy: { number: "asc" } } } },
    },
  });
  if (!t || t.format !== "GROUP_STAGE_KNOCKOUT") return false;
  const done = t.matches.filter((m) => m.stage === "GROUP" && m.status === "COMPLETED" && m.resultType && m.homeTeamId && m.awayTeamId);
  const pts = { win: t.pointsForWin, tie: t.pointsForTie, noResult: t.pointsForNoResult, loss: t.pointsForLoss };
  const standings = t.groups.map((g) => {
    const teams = t.teams.filter((x) => x.groupId === g.id);
    const ids = new Set(teams.map((x) => x.id));
    return computePointsTable(
      teams,
      done.filter((m) => ids.has(m.homeTeamId!)).map((m) => ({
        id: m.id,
        homeTeamId: m.homeTeamId!,
        awayTeamId: m.awayTeamId!,
        resultType: m.resultType!,
        winnerTeamId: m.winnerTeamId,
        oversPerInnings: m.oversPerInnings,
        ballsPerOver: m.ballsPerOver,
        innings: m.innings.map((i) => ({ teamId: i.battingTeamId, runs: i.runs, legalBalls: i.legalBalls, allOut: i.allOut })),
      })),
      pts,
    );
  });
  const seeds = playoffSeeds(standings, t.teamsAdvancingPerGroup);
  if (seeds.length < 2) return false;
  const slots = knockoutBracket(seeds);
  const firstStage = slots[0]?.stage;
  for (const sl of slots.filter((x) => x.stage === firstStage)) {
    const existing = t.matches.find((m) => m.bracketSlot === sl.slot);
    if (!existing) continue;
    if (onlyEmpty && (existing.homeTeamId || existing.awayTeamId || existing.status !== "SCHEDULED")) continue;
    await prisma.match.update({ where: { id: existing.id }, data: { homeTeamId: sl.homeTeamId, awayTeamId: sl.awayTeamId } });
  }
  return true;
}

/** When the last pool match finishes, fill the next round automatically. */
export async function autoAdvanceIfPoolsDone(tournamentId: string): Promise<void> {
  const [left, total] = await Promise.all([
    prisma.match.count({ where: { tournamentId, stage: "GROUP", status: { not: "COMPLETED" } } }),
    prisma.match.count({ where: { tournamentId, stage: "GROUP" } }),
  ]);
  if (total > 0 && left === 0) await seedPlayoffs(tournamentId, { onlyEmpty: true });
}
