/**
 * Informational odds derived from the win-probability model — shown only when the
 * viewer turns on "Show odds" in settings. Nothing here takes or settles bets.
 */
import { maxWickets, type BallKind, type MatchState } from "./scoring-engine";
import { winProbability, type TeamPrior } from "./win-predictor";

export interface OddsLine {
  favouriteId: string;
  favouriteShort: string;
  /** Rate in paise for the favourite, e.g. 45 means 1 → 0.45 (back) */
  back: number;
  lay: number;
  decimal: Record<string, number>;
}

const PAR_RPO: Record<BallKind, number> = { HARD: 7.6, TENNIS: 9.2, TAPE: 9.6, PUFF: 6.2 };

export function oddsLine(state: MatchState, priors?: Record<string, TeamPrior>): OddsLine | null {
  if (state.result) return null;
  const wp = winProbability(state, priors);
  const { teamA, teamB } = state.setup;
  const pa = (wp[teamA.id] ?? 50) / 100;
  const fav = pa >= 0.5 ? teamA : teamB;
  const pf = Math.max(0.5, fav.id === teamA.id ? pa : 1 - pa);
  const back = Math.max(1, Math.round((1 / pf - 1) * 100));
  const dec = (p: number) => Math.round((1 / Math.max(0.03, p)) * 100) / 100;
  return { favouriteId: fav.id, favouriteShort: fav.shortName, back, lay: back + 2, decimal: { [teamA.id]: dec(pa), [teamB.id]: dec(1 - pa) } };
}

/** Over checkpoints that suit the match length (10 overs → 6, 10; T20 → 6, 10, 15, 20 …). */
export function sessionCheckpoints(overs: number): number[] {
  if (overs <= 6) return [...new Set([Math.ceil(overs / 2), overs])];
  return [...[6, 10, 15, 20, 30, 40, 50].filter((c) => c < overs), overs];
}

export interface SessionLine {
  over: number;
  /** Actual score once the checkpoint is passed */
  actual: number | null;
  /** Projected range while still to come */
  low: number | null;
  high: number | null;
}

export function sessionLines(state: MatchState): SessionLine[] {
  const inn = state.innings[state.currentInningsIndex];
  if (inn.isSuperOver) return [];
  const { rules } = state.setup;
  const bpo = rules.ballsPerOver;
  const kind: BallKind = state.setup.ballType ?? (rules.singleBatter ? "PUFF" : "TENNIS");
  const par = PAR_RPO[kind];
  const maxW = maxWickets(state, inn);
  const resource = Math.pow(Math.max(0, maxW - inn.wickets) / Math.max(1, maxW), 0.55);
  const crr = inn.legalBalls ? (inn.runs / inn.legalBalls) * bpo : par;
  const rate = (inn.legalBalls < bpo ? 0.35 * crr + 0.65 * par : 0.6 * crr + 0.4 * par) * (0.55 + 0.45 * resource);

  // Running total at the end of each completed over
  const totals: number[] = [];
  let run = 0;
  for (const b of inn.balls) {
    run += b.totalRuns;
    if (b.isWicket && rules.local.minusRunsPerWicket > 0 && b.dismissal?.type !== "RETIRED_HURT") run -= rules.local.minusRunsPerWicket;
    if (b.endsOver) totals[b.overNumber] = run;
  }

  return sessionCheckpoints(rules.oversPerInnings).map((over) => {
    const ballsAt = over * bpo;
    if (inn.legalBalls >= ballsAt) return { over, actual: totals[over - 1] ?? inn.runs, low: null, high: null };
    if (inn.isComplete) return { over, actual: inn.runs, low: null, high: null };
    const projected = inn.runs + ((ballsAt - inn.legalBalls) / bpo) * rate;
    const spread = Math.max(1, Math.round(((ballsAt - inn.legalBalls) / bpo) * 0.6));
    return { over, actual: null, low: Math.round(projected) - spread, high: Math.round(projected) + spread };
  });
}

const ODDS_KEY = "innings:show-odds";

/** Odds are web-only: the Play Store app never shows them. */
export function oddsAllowed(): boolean {
  try {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    return !cap?.isNativePlatform?.();
  } catch {
    return true;
  }
}

export function readShowOdds(): boolean {
  if (!oddsAllowed()) return false;
  try {
    return localStorage.getItem(ODDS_KEY) === "1";
  } catch {
    return false;
  }
}
export function writeShowOdds(v: boolean): void {
  try {
    localStorage.setItem(ODDS_KEY, v ? "1" : "0");
  } catch {
    /* ignore */
  }
}
