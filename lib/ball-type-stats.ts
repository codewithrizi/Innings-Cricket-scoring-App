import { replay, type BallKind, type MatchSetup, type ScoringEvent } from "@/lib/scoring-engine";

/** Order the ball types are shown in. */
export const BALL_KINDS: BallKind[] = ["TAPE", "TENNIS", "HARD", "PUFF"];

export interface BallTypeLine {
  matches: number;
  /** innings where the player batted */
  innings: number;
  runs: number;
  balls: number;
  outs: number;
  fours: number;
  sixes: number;
  highScore: number;
  highNotOut: boolean;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
  bestWickets: number;
  bestRuns: number;
}

export type BallTypeStats = Record<BallKind, BallTypeLine>;

const blank = (): BallTypeLine => ({ matches: 0, innings: 0, runs: 0, balls: 0, outs: 0, fours: 0, sixes: 0, highScore: 0, highNotOut: false, wickets: 0, ballsBowled: 0, runsConceded: 0, bestWickets: 0, bestRuns: 0 });

/** Which ball a match was played with (older matches without the field: gully rules = puff, else tennis). */
export function kindOf(setup: MatchSetup): BallKind {
  const k = setup.ballType;
  if (k && (BALL_KINDS as string[]).includes(k)) return k;
  return setup.rules?.singleBatter ? "PUFF" : "TENNIS";
}

/**
 * A player's batting and bowling split by the ball used (tape / tennis / hard / puff),
 * worked out from every scored match, exactly like personalRecords. Super overs are excluded.
 */
export function ballTypeStats(userId: string, rows: { id: string; setup: unknown; events: unknown }[]): BallTypeStats {
  const out = { TAPE: blank(), TENNIS: blank(), HARD: blank(), PUFF: blank() } as BallTypeStats;
  for (const row of rows) {
    const setup = row.setup as MatchSetup;
    let state;
    try {
      state = replay(setup, row.events as ScoringEvent[]);
    } catch {
      continue;
    }
    const mine = [setup.teamA, setup.teamB].find((t) => t.players.some((p) => p.userId === userId));
    if (!mine) continue;
    const pid = mine.players.find((p) => p.userId === userId)!.id;
    const l = out[kindOf(setup)];
    l.matches++;
    for (const inn of state.innings) {
      if (inn.isSuperOver) continue;
      const b = inn.batters[pid];
      if (b && inn.battingTeamId === mine.id) {
        l.innings++;
        l.runs += b.runs;
        l.balls += b.balls;
        l.outs += b.isOut ? 1 : 0;
        l.fours += b.fours;
        l.sixes += b.sixes;
        if (b.runs > l.highScore || (b.runs === l.highScore && !b.isOut)) {
          l.highScore = b.runs;
          l.highNotOut = !b.isOut;
        }
      }
      const w = inn.bowlers[pid];
      if (w && inn.bowlingTeamId === mine.id && w.legalBalls > 0) {
        l.wickets += w.wickets;
        l.ballsBowled += w.legalBalls;
        l.runsConceded += w.runs;
        if (w.wickets > l.bestWickets || (w.wickets === l.bestWickets && w.wickets > 0 && w.runs < l.bestRuns)) {
          l.bestWickets = w.wickets;
          l.bestRuns = w.runs;
        }
      }
    }
  }
  return out;
}
