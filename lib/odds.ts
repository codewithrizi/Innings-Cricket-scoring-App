/**
 * Match rates and run lines derived from the win-probability model, shown with plain
 * cricket labels. For information only: nothing here takes or settles bets.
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

/** Expected runs per over from here: blends the current rate with the ball type's usual rate, scaled by wickets in hand. */
function expectedRpo(state: MatchState): number {
  const inn = state.innings[state.currentInningsIndex];
  const { rules } = state.setup;
  const bpo = rules.ballsPerOver;
  const kind: BallKind = state.setup.ballType ?? (rules.singleBatter ? "PUFF" : "TENNIS");
  const par = PAR_RPO[kind];
  const maxW = maxWickets(state, inn);
  const resource = Math.pow(Math.max(0, maxW - inn.wickets) / Math.max(1, maxW), 0.55);
  const crr = inn.legalBalls ? (inn.runs / inn.legalBalls) * bpo : par;
  return (inn.legalBalls < bpo ? 0.35 * crr + 0.65 * par : 0.6 * crr + 0.4 * par) * (0.55 + 0.45 * resource);
}

export interface OverLine {
  over: number; // 1-based
  /** Runs so far in this over (current over only) */
  sofar: number | null;
  low: number;
  high: number;
}

/** Runs expected in the current over and the next two (over-by-over lines). */
export function overLines(state: MatchState): OverLine[] {
  const inn = state.innings[state.currentInningsIndex];
  if (inn.isSuperOver || inn.isComplete || state.result) return [];
  const { rules } = state.setup;
  const bpo = rules.ballsPerOver;
  const rpo = expectedRpo(state);
  const cur = Math.floor(inn.legalBalls / bpo); // 0-based over in progress
  const inOver = inn.legalBalls % bpo;
  const sofar = inn.balls.filter((b) => b.overNumber === cur).reduce((a, b) => a + b.totalRuns, 0);
  const out: OverLine[] = [];
  for (let o = cur; o < Math.min(rules.oversPerInnings, cur + 3); o++) {
    const left = o === cur ? (bpo - inOver) / bpo : 1;
    const base = (o === cur ? sofar : 0) + rpo * left;
    const spread = Math.max(1, Math.round(1 + left * 1.2));
    out.push({ over: o + 1, sofar: o === cur && inOver > 0 ? sofar : null, low: Math.max(o === cur ? sofar : 0, Math.round(base) - spread), high: Math.round(base) + spread });
  }
  return out;
}

export function sessionLines(state: MatchState): SessionLine[] {
  const inn = state.innings[state.currentInningsIndex];
  if (inn.isSuperOver) return [];
  const { rules } = state.setup;
  const bpo = rules.ballsPerOver;
  const rate = expectedRpo(state);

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
    const cap = inn.target ?? Infinity; // a chase stops at the target
    return { over, actual: null, low: Math.min(cap, Math.round(projected) - spread), high: Math.min(cap, Math.round(projected) + spread) };
  });
}

/**
 * Number view (favourite rate, decimals) is switched off until the app is live on Play.
 * Turn on later with NEXT_PUBLIC_RATES_ENABLED=true (website setting, no new APK).
 */
export const RATES_ENABLED = process.env.NEXT_PUBLIC_RATES_ENABLED === "true";

export interface MatchPrefs {
  /** How the win chance is shown */
  winView: "graph" | "number";
  /** Runs in this over and the next two */
  overWise: boolean;
  /** Runs at 6 / 10 / 15 overs */
  mid: boolean;
  /** Runs at the end of the innings */
  full: boolean;
}
export const DEFAULT_PREFS: MatchPrefs = { winView: "graph", overWise: true, mid: true, full: true };
const PREFS_KEY = "innings:match-prefs";

export function readPrefs(): MatchPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") as Partial<MatchPrefs>;
    const p = { ...DEFAULT_PREFS, ...raw };
    if (!RATES_ENABLED) p.winView = "graph";
    return p;
  } catch {
    return DEFAULT_PREFS;
  }
}
export function writePrefs(p: MatchPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    window.dispatchEvent(new Event("innings:prefs"));
  } catch {
    /* ignore */
  }
}
