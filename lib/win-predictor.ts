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

const logistic = (x: number) => 1 / (1 + Math.exp(-x));
const clampPct = (p: number) => Math.round(Math.min(97, Math.max(3, p * 100)));

/** Share of scoring resources left with `wicketsLeft` of `maxW` wickets in hand. */
function resource(wicketsLeft: number, maxW: number): number {
  if (maxW <= 0) return 1;
  return Math.pow(Math.max(0, wicketsLeft) / maxW, 0.55);
}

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

function liveProbability(state: MatchState): WinProbability {
  const { teamA, teamB, rules } = state.setup;
  const ball: BallKind = state.setup.ballType ?? (rules.singleBatter ? "PUFF" : "TENNIS");
  const par = PAR_RPO[ball];
  const bpo = rules.ballsPerOver;
  // Rain cut: the current innings may have fewer balls than the rules say
  const totalBalls = state.innings[Math.min(state.currentInningsIndex, 1)]?.maxBalls ?? rules.oversPerInnings * bpo;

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
    else p = logistic((((ballsLeft / bpo) * par * 1.3) * resource(wktsLeft, cur.wicketLimit ?? 2) - need) / Math.max(3, need * 0.3 + 2));
    const c = clampPct(p);
    return { [cur.battingTeamId]: c, [cur.bowlingTeamId]: 100 - c };
  }
  if (state.phase === "TIE_DECISION") return { [teamA.id]: 50, [teamB.id]: 50 };

  const first = state.innings[0];
  const battingFirst = first.battingTeamId;
  const fieldingFirst = battingFirst === teamA.id ? teamB.id : teamA.id;

  let pBatFirst: number;
  if (state.currentInningsIndex === 0) {
    const progress = first.legalBalls / totalBalls;
    if (first.legalBalls === 0) return { [teamA.id]: 50, [teamB.id]: 50 };
    const maxW = maxWickets(state, first);
    const crr = (first.runs / first.legalBalls) * bpo;
    const rate = 0.55 * crr + 0.45 * par;
    const remainingOvers = (totalBalls - first.legalBalls) / bpo;
    const projected = first.runs + remainingOvers * rate * resource(maxW - first.wickets, maxW);
    const parTotal = (par * totalBalls) / bpo;
    const edge = (projected - parTotal) / Math.max(8, parTotal * 0.16);
    // Early in the innings the projection is noisy: pull toward 50%.
    pBatFirst = 0.5 + (logistic(edge) - 0.5) * Math.min(1, 0.35 + progress);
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
      const expected = (ballsLeft / bpo) * par * resource(wktsLeft, maxW);
      const spread = Math.max(5, need * 0.22 + 3);
      pChase = logistic((expected - need) / spread);
    }
    pBatFirst = 1 - pChase;
  }

  const a = clampPct(pBatFirst);
  return { [battingFirst]: a, [fieldingFirst]: 100 - a };
}
