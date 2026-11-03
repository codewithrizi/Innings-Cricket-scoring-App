import { prisma } from "@/lib/prisma";
import { assignGroups, computePointsTable, knockoutBracket, playoffSeeds, roundRobin } from "@/lib/points-table";
import { membersOf, readPlan, roundName } from "@/lib/rounds";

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
  const plan = readPlan(t.roundsPlan);
  const lastRound = plan ? plan.length : 1;
  const groups = t.groups.filter((g) => (plan ? g.round === lastRound : true));
  if (groups.length === 0) return false; // later group rounds not made yet
  const standings = poolStandings(t, groups);
  const seeds = playoffSeeds(standings, plan ? plan[plan.length - 1].advance : t.teamsAdvancingPerGroup);
  if (seeds.length < 2) return false;
  if (t.playoffStyle === "MANUAL") return false; // the admin sets every playoff match by hand
  if (t.playoffStyle === "IPL" && seeds.length === 4) {
    // Qualifier 1: 1st v 2nd · Eliminator: 3rd v 4th
    for (const [slot, home, away] of [["Q1", seeds[0], seeds[1]], ["E", seeds[2], seeds[3]]] as const) {
      const existing = t.matches.find((m) => m.bracketSlot === slot);
      if (!existing) continue;
      if (onlyEmpty && (existing.homeTeamId || existing.awayTeamId || existing.status !== "SCHEDULED")) continue;
      await prisma.match.update({ where: { id: existing.id }, data: { homeTeamId: home, awayTeamId: away } });
    }
    return true;
  }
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

type StandingsInput = {
  teams: { id: string; groupId: string | null; name: string; shortName: string }[];
  matches: { id: string; stage: string; status: string; resultType: string | null; groupId: string | null; homeTeamId: string | null; awayTeamId: string | null; winnerTeamId: string | null; oversPerInnings: number; ballsPerOver: number; innings: { battingTeamId: string; runs: number; legalBalls: number; allOut: boolean }[] }[];
  pointsForWin: number;
  pointsForTie: number;
  pointsForNoResult: number;
  pointsForLoss: number;
};

/** Points table of each pool (ICC: points, then net run rate), counting only that pool's matches. */
export function poolStandings(t: StandingsInput, groups: { id: string; round: number; teamIds: string[] }[]) {
  const pts = { win: t.pointsForWin, tie: t.pointsForTie, noResult: t.pointsForNoResult, loss: t.pointsForLoss };
  return groups.map((g) => {
    const teams = membersOf(g, t.teams);
    return computePointsTable(
      teams as never,
      t.matches
        .filter((m) => m.stage === "GROUP" && m.groupId === g.id && m.status === "COMPLETED" && m.resultType && m.homeTeamId && m.awayTeamId)
        .map((m) => ({
          id: m.id,
          homeTeamId: m.homeTeamId!,
          awayTeamId: m.awayTeamId!,
          resultType: m.resultType! as never,
          winnerTeamId: m.winnerTeamId,
          oversPerInnings: m.oversPerInnings,
          ballsPerOver: m.ballsPerOver,
          innings: m.innings.map((i) => ({ teamId: i.battingTeamId, runs: i.runs, legalBalls: i.legalBalls, allOut: i.allOut })),
        })),
      pts,
    );
  });
}

/**
 * Next group round: the top teams of every pool are spread over the new pools (pool winners
 * apart, snake order) and each new pool plays a round robin. Returns true when a round was made.
 */
export async function advanceRound(tournamentId: string): Promise<boolean> {
  const t = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { groups: { orderBy: [{ round: "asc" }, { order: "asc" }] }, teams: { where: { registrationStatus: "APPROVED" } }, matches: { include: { innings: { orderBy: { number: "asc" } } } } },
  });
  const plan = readPlan(t?.roundsPlan);
  if (!t || !plan) return false;
  const current = Math.max(1, ...t.groups.map((g) => g.round));
  if (current >= plan.length) return false;
  const now = t.groups.filter((g) => g.round === current);
  const ids = new Set(now.map((g) => g.id));
  const roundMatches = t.matches.filter((m) => m.stage === "GROUP" && m.groupId && ids.has(m.groupId));
  if (roundMatches.length === 0 || roundMatches.some((m) => m.status !== "COMPLETED")) return false;
  const seeds = playoffSeeds(poolStandings(t, now), plan[current - 1].advance);
  const next = plan[current];
  const pools = assignGroups(seeds, next.pools);
  const base = { tournamentId, oversPerInnings: t.oversPerInnings, ballsPerOver: t.ballsPerOver, maxOversPerBowler: t.maxOversPerBowler, playersPerSide: t.playersPerSide, matchFormat: t.matchFormat };
  let n = Math.max(0, ...t.matches.map((m) => m.matchNumber ?? 0)) + 1;
  const maxOrder = Math.max(0, ...t.groups.map((g) => g.order));
  for (let i = 0; i < pools.length; i++) {
    const g = await prisma.tournamentGroup.create({ data: { tournamentId, name: roundName(current + 1, i, pools.length), order: maxOrder + i + 1, round: current + 1, teamIds: pools[i] } });
    const fx = roundRobin(pools[i]);
    if (fx.length) await prisma.match.createMany({ data: fx.map((f) => ({ ...base, stage: "GROUP" as const, groupId: g.id, matchNumber: n++, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId })) });
  }
  return true;
}

/** When the last pool match finishes: make the next group round, or fill the knockouts. */
export async function autoAdvanceIfPoolsDone(tournamentId: string): Promise<void> {
  const [left, total] = await Promise.all([
    prisma.match.count({ where: { tournamentId, stage: "GROUP", status: { not: "COMPLETED" } } }),
    prisma.match.count({ where: { tournamentId, stage: "GROUP" } }),
  ]);
  if (total > 0 && left === 0) {
    if (await advanceRound(tournamentId)) return;
    await seedPlayoffs(tournamentId, { onlyEmpty: true });
  }
}

type Base = { tournamentId: string; oversPerInnings: number; ballsPerOver: number; maxOversPerBowler: number | null; playersPerSide: number; matchFormat: "T10" | "T20" | "ODI" | "CUSTOM" };

/**
 * IPL-style playoffs for the top 4:
 * Qualifier 1 (1st v 2nd) → winner to the Final, loser to Qualifier 2;
 * Eliminator (3rd v 4th) → winner to Qualifier 2, loser out;
 * Qualifier 2 → winner to the Final.
 */
export async function createIplPlayoffs(base: Base, startNumber: number): Promise<void> {
  const final = await prisma.match.create({ data: { ...base, stage: "FINAL", bracketSlot: "F", matchNumber: startNumber + 3 } });
  const q2 = await prisma.match.create({ data: { ...base, stage: "QUALIFIER", bracketSlot: "Q2", matchNumber: startNumber + 2, nextMatchId: final.id, nextMatchSlot: "AWAY" } });
  await prisma.match.create({ data: { ...base, stage: "QUALIFIER", bracketSlot: "Q1", matchNumber: startNumber, nextMatchId: final.id, nextMatchSlot: "HOME", loserNextMatchId: q2.id, loserNextMatchSlot: "HOME" } });
  await prisma.match.create({ data: { ...base, stage: "ELIMINATOR", bracketSlot: "E", matchNumber: startNumber + 1, nextMatchId: q2.id, nextMatchSlot: "AWAY" } });
}

/**
 * After an admin adds or retypes playoff matches by hand, wire up who goes where
 * (only where it isn't wired yet): Q1 → Final + loser → Q2, Eliminator → Q2, Q2 → Final,
 * SF1/SF2 → Final, QF1–4 → SF1/SF2.
 */
export async function relinkPlayoffs(tournamentId: string): Promise<void> {
  const ms = await prisma.match.findMany({ where: { tournamentId, bracketSlot: { not: null } }, select: { id: true, bracketSlot: true, nextMatchId: true, loserNextMatchId: true } });
  const by = new Map(ms.map((m) => [m.bracketSlot!, m]));
  const link = async (from: string, to: string, side: "HOME" | "AWAY", loser = false) => {
    const a = by.get(from);
    const b = by.get(to);
    if (!a || !b) return;
    if (loser ? a.loserNextMatchId : a.nextMatchId) return;
    await prisma.match.update({ where: { id: a.id }, data: loser ? { loserNextMatchId: b.id, loserNextMatchSlot: side } : { nextMatchId: b.id, nextMatchSlot: side } });
  };
  await link("Q1", "F", "HOME");
  await link("Q1", "Q2", "HOME", true);
  await link("E", "Q2", "AWAY");
  await link("Q2", "F", "AWAY");
  await link("SF1", "F", "HOME");
  await link("SF2", "F", "AWAY");
  await link("QF1", "SF1", "HOME");
  await link("QF2", "SF1", "AWAY");
  await link("QF3", "SF2", "HOME");
  await link("QF4", "SF2", "AWAY");
}
