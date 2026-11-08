import { replay, type MatchSetup, type ScoringEvent } from "@/lib/scoring-engine";

/** A player's best performances, worked out ball by ball from every scored match they played. */
export interface PersonalRecords {
  matches: number;
  /** career totals across these matches (super overs excluded) */
  totals: { runs: number; balls: number; outs: number; fours: number; sixes: number; wickets: number; ballsBowled: number; runsConceded: number };
  bestScore: { runs: number; balls: number; notOut: boolean; vs: string; matchId: string; at: number } | null;
  bestBowling: { wickets: number; runs: number; overs: string; vs: string; matchId: string; at: number } | null;
  /** fewest balls to reach 50 */
  fastestFifty: { balls: number; vs: string; matchId: string; at: number } | null;
  /** most balls faced in one innings */
  longestInnings: { balls: number; runs: number; vs: string; matchId: string; at: number } | null;
  mostSixes: { sixes: number; vs: string; matchId: string; at: number } | null;
  /** best economy, at least 2 overs */
  bestEconomy: { econ: number; overs: string; vs: string; matchId: string; at: number } | null;
}

const ov = (balls: number, bpo: number) => `${Math.floor(balls / bpo)}${balls % bpo ? `.${balls % bpo}` : ""}`;

export function personalRecords(userId: string, rows: { id: string; setup: unknown; events: unknown; startedAt: Date }[]): PersonalRecords {
  const r: PersonalRecords = { matches: 0, totals: { runs: 0, balls: 0, outs: 0, fours: 0, sixes: 0, wickets: 0, ballsBowled: 0, runsConceded: 0 }, bestScore: null, bestBowling: null, fastestFifty: null, longestInnings: null, mostSixes: null, bestEconomy: null };
  for (const row of rows) {
    const setup = row.setup as MatchSetup;
    let state;
    try {
      state = replay(setup, row.events as ScoringEvent[]);
    } catch {
      continue;
    }
    const sides = [setup.teamA, setup.teamB];
    const mine = sides.find((t) => t.players.some((p) => p.userId === userId));
    if (!mine) continue;
    const opp = mine === setup.teamA ? setup.teamB : setup.teamA;
    const pid = mine.players.find((p) => p.userId === userId)!.id;
    const bpo = setup.rules.ballsPerOver || 6;
    const at = row.startedAt.getTime();
    const vs = opp.shortName || opp.name;
    r.matches++;
    for (const inn of state.innings) {
      if (inn.isSuperOver) continue;
      const b = inn.batters[pid];
      if (b && inn.battingTeamId === mine.id) {
        const notOut = !b.isOut;
        r.totals.runs += b.runs;
        r.totals.balls += b.balls;
        r.totals.outs += b.isOut ? 1 : 0;
        r.totals.fours += b.fours;
        r.totals.sixes += b.sixes;
        if (!r.bestScore || b.runs > r.bestScore.runs || (b.runs === r.bestScore.runs && b.balls < r.bestScore.balls)) r.bestScore = { runs: b.runs, balls: b.balls, notOut, vs, matchId: row.id, at };
        if (b.balls > 0 && (!r.longestInnings || b.balls > r.longestInnings.balls)) r.longestInnings = { balls: b.balls, runs: b.runs, vs, matchId: row.id, at };
        if (b.sixes > 0 && (!r.mostSixes || b.sixes > r.mostSixes.sixes)) r.mostSixes = { sixes: b.sixes, vs, matchId: row.id, at };
        if (b.runs >= 50) {
          // balls faced when the 50 came up (no-balls count as faced, wides don't)
          let runs = 0, faced = 0;
          for (const ball of inn.balls) {
            if (ball.strikerId !== pid) continue;
            if (ball.extra !== "WIDE") faced++;
            runs += ball.batRuns;
            if (runs >= 50) break;
          }
          if (runs >= 50 && (!r.fastestFifty || faced < r.fastestFifty.balls)) r.fastestFifty = { balls: faced, vs, matchId: row.id, at };
        }
      }
      const w = inn.bowlers[pid];
      if (w && inn.bowlingTeamId === mine.id && w.legalBalls > 0) {
        r.totals.wickets += w.wickets;
        r.totals.ballsBowled += w.legalBalls;
        r.totals.runsConceded += w.runs;
        if (!r.bestBowling || w.wickets > r.bestBowling.wickets || (w.wickets === r.bestBowling.wickets && w.runs < r.bestBowling.runs))
          r.bestBowling = { wickets: w.wickets, runs: w.runs, overs: ov(w.legalBalls, bpo), vs, matchId: row.id, at };
        if (w.legalBalls >= 2 * bpo) {
          const econ = (w.runs * bpo) / w.legalBalls;
          if (!r.bestEconomy || econ < r.bestEconomy.econ) r.bestEconomy = { econ, overs: ov(w.legalBalls, bpo), vs, matchId: row.id, at };
        }
      }
    }
  }
  return r;
}
