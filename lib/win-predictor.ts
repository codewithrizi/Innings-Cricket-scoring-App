/**
 * Win probability from the live match state.
 *
 * First innings: project the final total from the current rate (blended with a par
 * rate for the ball type) scaled by wickets in hand, then compare it to par.
 * Chase: compare the runs the batting side can still be expected to make
 * (balls left × par rate × wickets-in-hand resource) with the runs needed.
 * Deliberately simple and deterministic — every device shows the same number.
 */
import { maxWickets, type BallKind, type MatchState } from "./scoring-engine";

const PAR_RPO: Record<BallKind, number> = { HARD: 7.6, TENNIS: 9.2, TAPE: 9.6, PUFF: 6.2 };

const clampPct = (p: number) => Math.round(Math.min(97, Math.max(3, p * 100)));

export interface WinProbability {
  /** Percent for each team id; sums to 100 */
  [teamId: string]: number;
}

/** Historical strength used only before the first ball is bowled. */
export interface TeamPrior {
  rating: number;
  played: number;
}

/** Elo expectation: chance that team A beats team B from past results. */
export function priorProbability(a: TeamPrior | undefined, b: TeamPrior | undefined): number {
  if (!a || !b || (a.played === 0 && b.played === 0)) return 0.5;
  return 1 / (1 + Math.pow(10, (b.rating - a.rating) / 400));
}

/**
 * Before the first ball: purely from the teams' track record (Elo).
 * From the first ball onwards: purely from this match's live situation.
 */
export function winProbability(state: MatchState, priors?: Record<string, TeamPrior>): WinProbability {
  const started = state.innings.some((i) => i.balls.length > 0);
  if (!started && !state.result) {
    const { teamA, teamB } = state.setup;
    const pa = clampPct(priorProbability(priors?.[teamA.id], priors?.[teamB.id]));
    return { [teamA.id]: pa, [teamB.id]: 100 - pa };
  }
  return liveProbability(state);
}

/** Standard normal CDF (Abramowitz–Stegun). */
function phi(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

/**
 * Batting rate estimate (runs per ball): this innings' rate pulled toward `priorRpb`.
 * With few balls bowled it stays close to the prior, so 13 off 4 balls doesn't look like 19 an over.
 */
function rateEstimate(runs: number, balls: number, priorRpb: number, priorBalls: number): number {
  return (runs + priorRpb * priorBalls) / (balls + priorBalls);
}

/**
 * Expected runs (and spread) from `balls` balls with `wickets` of `maxW` in hand.
 * Wickets matter more when lots of balls remain: a side usually loses ~80% of its wickets over a full innings.
 */
function remaining(balls: number, wickets: number, maxW: number, rpb: number, totalBalls: number): { mean: number; sd: number } {
  if (balls <= 0 || wickets <= 0) return { mean: 0, sd: 0.01 };
  const ballsPerWicket = totalBalls / Math.max(1, maxW * 0.8);
  const wicketsNeeded = balls / ballsPerWicket;
  const factor = wickets >= wicketsNeeded ? 1 : Math.pow(wickets / wicketsNeeded, 0.7);
  const mean = balls * rpb * factor;
  // ball-to-ball randomness + uncertainty about the rate itself
  const sd = Math.sqrt(balls * (1.5 * rpb + 0.5) + Math.pow(0.15 * mean, 2)) + 1;
  return { mean, sd };
}

function liveProbability(state: MatchState): WinProbability {
  const { teamA, teamB, rules } = state.setup;
  const ball: BallKind = state.setup.ballType ?? (rules.singleBatter ? "PUFF" : "TENNIS");
  const par = PAR_RPO[ball];
  const bpo = rules.ballsPerOver;
  const parRpb = par / bpo;
  // Rain cut: the current innings may have fewer balls than the rules say
  const totalBalls = state.innings[Math.min(state.currentInningsIndex, 1)]?.maxBalls ?? rules.oversPerInnings * bpo;
  const firstBalls = state.innings[0]?.maxBalls ?? rules.oversPerInnings * bpo;
  // How strongly the expected rate holds against what's been scored: worth most of an innings,
  // so a few big hits move it a little, a whole innings of them moves it a lot
  const PRIOR_BALLS = Math.max(3 * bpo, Math.round(totalBalls * 0.75));

  if (state.result) {
    if (state.result.winnerTeamId) return { [state.result.winnerTeamId]: 100, [state.result.winnerTeamId === teamA.id ? teamB.id : teamA.id]: 0 };
    return { [teamA.id]: 50, [teamB.id]: 50 };
  }

  // Super over: first half → coin toss; second half → chase maths on 1 over / 2 wickets.
  if (state.currentInningsIndex >= 2) {
    const idx = state.currentInningsIndex;
    const cur = state.innings[idx];
    if (idx % 2 === 0) return { [teamA.id]: 50, [teamB.id]: 50 };
    const need = (cur.target ?? 0) - cur.runs;
    const ballsLeft = (cur.maxBalls ?? bpo) - cur.legalBalls;
    const wktsLeft = (cur.wicketLimit ?? 2) - cur.wickets;
    let p: number;
    if (need <= 0) p = 1;
    else if (ballsLeft <= 0 || wktsLeft <= 0) p = 0;
    else {
      const r = remaining(ballsLeft, wktsLeft, cur.wicketLimit ?? 2, parRpb * 1.3, cur.maxBalls ?? bpo);
      p = 1 - phi((need - 0.5 - r.mean) / r.sd);
    }
    const c = clampPct(p);
    return { [cur.battingTeamId]: c, [cur.bowlingTeamId]: 100 - c };
  }
  if (state.phase === "TIE_DECISION") return { [teamA.id]: 50, [teamB.id]: 50 };

  const first = state.innings[0];
  const battingFirst = first.battingTeamId;
  const fieldingFirst = battingFirst === teamA.id ? teamB.id : teamA.id;

  let pBatFirst: number;
  if (state.currentInningsIndex === 0) {
    if (first.legalBalls === 0) return { [teamA.id]: 50, [teamB.id]: 50 };
    const maxW = maxWickets(state, first);
    const rpb1 = rateEstimate(first.runs, first.legalBalls, parRpb, PRIOR_BALLS);
    const rest = remaining(totalBalls - first.legalBalls, maxW - first.wickets, maxW, rpb1, totalBalls);
    const projected = first.runs + rest.mean;
    // The side chasing bats on the same pitch: expect par, nudged toward how this pitch is playing
    const chaseRpb = 0.5 * parRpb + 0.5 * rpb1;
    const chase = remaining(totalBalls, maxW, maxW, chaseRpb, totalBalls);
    const sd = Math.sqrt(rest.sd * rest.sd + chase.sd * chase.sd);
    pBatFirst = phi((projected - chase.mean) / sd);
  } else {
    const chase = state.innings[1];
    const need = (chase.target ?? first.runs + 1) - chase.runs;
    const ballsLeft = totalBalls - chase.legalBalls;
    const maxW = maxWickets(state, chase);
    const wktsLeft = maxW - chase.wickets;
    let pChase: number;
    if (need <= 0) pChase = 1;
    else if (ballsLeft <= 0 || wktsLeft <= 0) pChase = 0;
    else {
      // Expected rate: par, the first innings on this pitch, and the chase so far
      const pitchRpb = 0.5 * parRpb + 0.5 * (first.legalBalls ? first.runs / Math.max(first.legalBalls, firstBalls * 0.5) : parRpb);
      const rpb = rateEstimate(chase.runs, chase.legalBalls, pitchRpb, PRIOR_BALLS);
      const r = remaining(ballsLeft, wktsLeft, maxW, rpb, totalBalls);
      // need runs means scoring at least `need`: P(runs ≥ need) with a continuity correction
      pChase = 1 - phi((need - 0.5 - r.mean) / r.sd);
    }
    pBatFirst = 1 - pChase;
  }

  const a = clampPct(pBatFirst);
  return { [battingFirst]: a, [fieldingFirst]: 100 - a };
}
