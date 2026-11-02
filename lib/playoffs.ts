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

/** When the last pool match finishes, fill the next round automatically. */
export async function autoAdvanceIfPoolsDone(tournamentId: string): Promise<void> {
  const [left, total] = await Promise.all([
    prisma.match.count({ where: { tournamentId, stage: "GROUP", status: { not: "COMPLETED" } } }),
    prisma.match.count({ where: { tournamentId, stage: "GROUP" } }),
  ]);
  if (total > 0 && left === 0) await seedPlayoffs(tournamentId, { onlyEmpty: true });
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
