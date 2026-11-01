import { prisma } from "@/lib/prisma";
import type { MatchState } from "@/lib/scoring-engine";
import type { TeamPrior } from "@/lib/win-predictor";

const K = 32;

/** One identity per team name across quick matches and tournaments. */
export function teamKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80);
}

export async function getPriors(names: string[]): Promise<Record<string, TeamPrior & { won: number; lost: number; tied: number; rrFor: number | null; rrAgainst: number | null }>> {
  const keys = [...new Set(names.map(teamKey))];
  const rows = await prisma.teamRating.findMany({ where: { key: { in: keys } } });
  const out: Record<string, TeamPrior & { won: number; lost: number; tied: number; rrFor: number | null; rrAgainst: number | null }> = {};
  for (const r of rows) {
    out[r.key] = {
      rating: r.rating,
      played: r.played,
      won: r.won,
      lost: r.lost,
      tied: r.tied,
      rrFor: r.ballsFaced ? Math.round((r.runsFor / r.ballsFaced) * 600) / 100 : null,
      rrAgainst: r.ballsBowled ? Math.round((r.runsAgainst / r.ballsBowled) * 600) / 100 : null,
    };
  }
  return out;
}

/** Fold a completed match into both teams' Elo rating and run-rate totals (main innings only). */
export async function applyResult(state: MatchState): Promise<void> {
  if (!state.result) return;
  const { teamA, teamB, rules } = state.setup;
  const fullBalls = rules.oversPerInnings * rules.ballsPerOver;
  const [ka, kb] = [teamKey(teamA.name), teamKey(teamB.name)];
  if (ka === kb) return;
  const [ra, rb] = await Promise.all([ka, kb].map((key, i) => prisma.teamRating.upsert({ where: { key }, create: { key, displayName: i === 0 ? teamA.name : teamB.name }, update: {} })));

  const expectedA = 1 / (1 + Math.pow(10, (rb.rating - ra.rating) / 400));
  const scoreA = state.result.type === "TIE" || state.result.type === "NO_RESULT" ? 0.5 : state.result.winnerTeamId === teamA.id ? 1 : 0;
  const delta = K * (scoreA - expectedA);

  const stats = (teamId: string) => {
    let runsFor = 0, ballsFaced = 0, runsAgainst = 0, ballsBowled = 0;
    for (const inn of state.innings.slice(0, 2)) {
      const balls = inn.completionReason === "ALL_OUT" ? fullBalls : inn.legalBalls;
      if (inn.battingTeamId === teamId) { runsFor += inn.runs; ballsFaced += balls; }
      else { runsAgainst += inn.runs; ballsBowled += balls; }
    }
    return { runsFor: { increment: runsFor }, ballsFaced: { increment: ballsFaced }, runsAgainst: { increment: runsAgainst }, ballsBowled: { increment: ballsBowled } };
  };
  const outcome = (s: number) => (s === 1 ? { won: { increment: 1 } } : s === 0 ? { lost: { increment: 1 } } : { tied: { increment: 1 } });

  await prisma.$transaction([
    prisma.teamRating.update({ where: { key: ka }, data: { rating: ra.rating + delta, played: { increment: 1 }, displayName: teamA.name, ...outcome(scoreA), ...stats(teamA.id) } }),
    prisma.teamRating.update({ where: { key: kb }, data: { rating: rb.rating - delta, played: { increment: 1 }, displayName: teamB.name, ...outcome(1 - scoreA), ...stats(teamB.id) } }),
  ]);
}
