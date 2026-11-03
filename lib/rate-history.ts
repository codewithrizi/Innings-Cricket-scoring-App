import { formatOvers, replayEachBall, type MatchSetup, type ScoringEvent } from "./scoring-engine";
import { winProbability } from "./win-predictor";

export interface RatePoint {
  /** Ball index across the whole match (innings 1 then innings 2) */
  i: number;
  innings: number;
  favId: string;
  favShort: string;
  rate: number;
  lay: number;
  battingShort: string;
  score: string;
  wicket: boolean;
}

/** Favourite rate after every ball (same maths as the Number view), for the match-rates graph. */
export function rateHistory(setup: MatchSetup, events: readonly ScoringEvent[]): RatePoint[] {
  const out: RatePoint[] = [];
  const bpo = setup.rules.ballsPerOver;
  replayEachBall(setup, events, (s) => {
    const idx = s.currentInningsIndex;
    if (idx > 1) return; // super overs left out
    const inn = s.innings[idx];
    const last = inn.balls[inn.balls.length - 1];
    if (!last) return;
    const wp = winProbability(s);
    const { teamA, teamB } = s.setup;
    const pa = (wp[teamA.id] ?? 50) / 100;
    const fav = pa >= 0.5 ? teamA : teamB;
    const pf = Math.max(0.5, fav.id === teamA.id ? pa : 1 - pa);
    const rate = Math.max(1, Math.round((1 / pf - 1) * 100));
    const bat = teamA.id === inn.battingTeamId ? teamA : teamB;
    out.push({ i: out.length, innings: idx, favId: fav.id, favShort: fav.shortName, rate, lay: rate + 2, battingShort: bat.shortName, score: `${inn.runs}-${inn.wickets} (${formatOvers(inn.legalBalls, bpo)})`, wicket: last.isWicket && last.dismissal?.type !== "RETIRED_HURT" });
  });
  return out;
}
