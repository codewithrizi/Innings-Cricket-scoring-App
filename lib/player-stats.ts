import { prisma } from "@/lib/prisma";
import type { MatchState } from "@/lib/scoring-engine";

interface Line {
  batted: boolean;
  out: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  ballsBowled: number;
  runsConceded: number;
  wickets: number;
  maidens: number;
  catches: number;
  runOuts: number;
  stumpings: number;
}

const empty = (): Line => ({ batted: false, out: false, runs: 0, balls: 0, fours: 0, sixes: 0, ballsBowled: 0, runsConceded: 0, wickets: 0, maidens: 0, catches: 0, runOuts: 0, stumpings: 0 });

/**
 * Add a completed match to every linked player's career totals.
 * Only players with a userId in the match setup (linked accounts) are counted.
 * Super overs are excluded, as in official records.
 */
export async function applyPlayerStats(state: MatchState, sign: 1 | -1 = 1, only?: { userId: string; trusted: true }): Promise<void> {
  if (!state.result) return;
  const players = [...state.setup.teamA.players.map((p) => ({ ...p, teamId: state.setup.teamA.id })), ...state.setup.teamB.players.map((p) => ({ ...p, teamId: state.setup.teamB.id }))].filter((p) => p.userId && (!only || p.userId === only.userId));
  if (players.length === 0) return;
  // Trust a userId only if that player row really is linked to that account
  // (skipped when the caller has just checked it, e.g. a player claiming their old matches).
  const ids = players.map((p) => p.id);
  const [tp, sq] = await Promise.all([
    prisma.teamPlayer.findMany({ where: { id: { in: ids }, userId: { not: null } }, select: { id: true, userId: true } }),
    prisma.teamSquadMember.findMany({ where: { id: { in: ids }, userId: { not: null } }, select: { id: true, userId: true } }),
  ]);
  const verified = new Map([...tp, ...sq].map((r) => [r.id, r.userId!]));
  // Quick matches loaded from a Team ID number their players (A1, A2…); there the account counts
  // when a real roster row links that account under the same name.
  const nameKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const uids = [...new Set(players.map((p) => p.userId!))];
  const [tpn, sqn] = await Promise.all([
    prisma.teamPlayer.findMany({ where: { userId: { in: uids } }, select: { userId: true, displayName: true } }),
    prisma.teamSquadMember.findMany({ where: { userId: { in: uids } }, select: { userId: true, displayName: true } }),
  ]);
  const rosterNames = new Set([...tpn, ...sqn].map((r) => `${r.userId}|${nameKey(r.displayName)}`));
  for (let i = players.length - 1; i >= 0; i--) {
    const p = players[i];
    const ok = !!only?.trusted || verified.get(p.id) === p.userId || rosterNames.has(`${p.userId}|${nameKey(p.name)}`);
    if (!ok) players.splice(i, 1);
  }
  if (players.length === 0) return;
  const lines = new Map<string, Line>(players.map((p) => [p.id, empty()]));

  for (const inn of state.innings.slice(0, 2)) {
    for (const b of Object.values(inn.batters)) {
      const l = lines.get(b.id);
      if (!l) continue;
      l.batted = true;
      l.out = l.out || b.isOut;
      l.runs += b.runs;
      l.balls += b.balls;
      l.fours += b.fours;
      l.sixes += b.sixes;
    }
    for (const bw of Object.values(inn.bowlers)) {
      const l = lines.get(bw.id);
      if (!l) continue;
      l.ballsBowled += bw.legalBalls;
      l.runsConceded += bw.runs;
      l.wickets += bw.wickets;
      l.maidens += bw.maidens;
    }
    for (const ball of inn.balls) {
      const d = ball.dismissal;
      if (!d?.fielderId) continue;
      const l = lines.get(d.fielderId);
      if (!l) continue;
      if (d.type === "CAUGHT" || d.type === "WALL_CATCH" || d.type === "NET_CATCH") l.catches += 1;
      else if (d.type === "RUN_OUT") l.runOuts += 1;
      else if (d.type === "STUMPED") l.stumpings += 1;
    }
  }

  for (const p of players) {
    const l = lines.get(p.id)!;
    const userId = p.userId!;
    const current = await prisma.playerStat.findUnique({ where: { userId } });
    const better = l.wickets > (current?.bestWickets ?? 0) || (l.wickets === (current?.bestWickets ?? 0) && l.wickets > 0 && l.runsConceded < (current?.bestRuns ?? Infinity));
    const won = state.result.winnerTeamId === p.teamId ? 1 : 0;
    const inc = {
      matches: { increment: sign * (1) },
      innings: { increment: sign * (l.batted ? 1 : 0) },
      notOuts: { increment: sign * (l.batted && !l.out ? 1 : 0) },
      runs: { increment: sign * (l.runs) },
      ballsFaced: { increment: sign * (l.balls) },
      fours: { increment: sign * (l.fours) },
      sixes: { increment: sign * (l.sixes) },
      fifties: { increment: sign * (l.runs >= 50 && l.runs < 100 ? 1 : 0) },
      hundreds: { increment: sign * (l.runs >= 100 ? 1 : 0) },
      ducks: { increment: sign * (l.batted && l.out && l.runs === 0 ? 1 : 0) },
      ballsBowled: { increment: sign * (l.ballsBowled) },
      runsConceded: { increment: sign * (l.runsConceded) },
      wickets: { increment: sign * (l.wickets) },
      maidens: { increment: sign * (l.maidens) },
      catches: { increment: sign * (l.catches) },
      runOuts: { increment: sign * (l.runOuts) },
      stumpings: { increment: sign * (l.stumpings) },
      wins: { increment: sign * (won) },
    };
    if (sign === -1) {
      // Taking a reset match back out: counts go down; best figures stay as they were.
      if (current) await prisma.playerStat.update({ where: { userId }, data: inc });
      continue;
    }
    await prisma.playerStat.upsert({
      where: { userId },
      create: {
        userId,
        matches: 1,
        innings: l.batted ? 1 : 0,
        notOuts: l.batted && !l.out ? 1 : 0,
        runs: l.runs,
        ballsFaced: l.balls,
        fours: l.fours,
        sixes: l.sixes,
        highScore: l.runs,
        fifties: l.runs >= 50 && l.runs < 100 ? 1 : 0,
        hundreds: l.runs >= 100 ? 1 : 0,
        ducks: l.batted && l.out && l.runs === 0 ? 1 : 0,
        ballsBowled: l.ballsBowled,
        runsConceded: l.runsConceded,
        wickets: l.wickets,
        maidens: l.maidens,
        bestWickets: l.wickets,
        bestRuns: l.wickets > 0 ? l.runsConceded : 0,
        catches: l.catches,
        runOuts: l.runOuts,
        stumpings: l.stumpings,
        wins: won,
      },
      update: {
        ...inc,
        ...(l.runs > (current?.highScore ?? 0) ? { highScore: l.runs } : {}),
        ...(better ? { bestWickets: l.wickets, bestRuns: l.runsConceded } : {}),
      },
    });
  }
}
