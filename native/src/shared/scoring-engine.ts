/**
 * Innings — Scoring Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure, event-sourced state machine. The match state is ALWAYS derived:
 *
 *     state = events.reduce(applyEvent, createInitialState(setup))
 *
 * Undo is therefore atomic and exact: drop the last delivery (plus any manual
 * events recorded after it) and replay. Bowler figures, batter figures, strike
 * and free-hit status are all re-derived, so nothing can drift out of sync.
 *
 * No React, no I/O, no Date.now() — safe to run on server, client and in tests.
 */

// ── Configuration ────────────────────────────────────────────────────────────

export type ExtraType = "NONE" | "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE";

export type DismissalType =
  | "BOWLED"
  | "CAUGHT"
  | "RUN_OUT"
  | "LBW"
  | "STUMPED"
  | "HIT_WICKET"
  | "RETIRED_OUT"
  | "RETIRED_HURT"
  | "OBSTRUCTING_FIELD"
  | "NET_CATCH"
  // Puff Ball Gully mode
  | "BODY_HIT"
  | "WALL_CATCH"
  | "SIX_OUT";

export interface ExtrasConfig {
  /** Penalty runs awarded for a wide (excluding runs ran). Default 1. */
  wideRuns: number;
  /** Penalty runs awarded for a no-ball (excluding bat runs). Default 1. */
  noBallRuns: number;
  /** Whether a wide must be re-bowled (i.e. not counted as a legal ball). */
  wideReball: boolean;
  /** Whether a no-ball must be re-bowled. */
  noBallReball: boolean;
  freeHitOnNoBall: boolean;
  byesAllowed: boolean;
  legByesAllowed: boolean;
}

export interface LocalRules {
  /** Box cricket: a ball hit straight into the boundary net scores this many instead of 4/6. */
  boxCricket: { directBoundaryRuns: number } | null;
  /** Catch off the side/back net counts as out. */
  netCatchOut: boolean;
  /** Runs deducted from the batting total on every dismissal (0 = off). */
  minusRunsPerWicket: number;
  /** Batter must retire (not out) on reaching this score. Null = off. */
  retireAtRuns: number | null;
}

export interface MatchRules {
  oversPerInnings: number;
  ballsPerOver: number;
  /** Max overs per bowler. Null → ceil(overs / 5) (standard limited-overs quota). */
  maxOversPerBowler: number | null;
  playersPerSide: number;
  powerplayOvers: number;
  /** Last batter may continue alone. */
  lastManStands: boolean;
  /**
   * Gully mode: one batter at a time, no non-striker. Strike never rotates and the
   * innings ends only when every player is out. Optional for backwards compatibility.
   */
  singleBatter?: boolean;
  /** Gully mode: hitting a six is OUT (no runs). */
  sixIsOut?: boolean;
  /** Display name of the game mode, e.g. "Puff Ball Gully". */
  modeName?: string;
  extras: ExtrasConfig;
  local: LocalRules;
}

export const DEFAULT_EXTRAS: ExtrasConfig = {
  wideRuns: 1,
  noBallRuns: 1,
  wideReball: true,
  noBallReball: true,
  freeHitOnNoBall: true,
  byesAllowed: true,
  legByesAllowed: true,
};

export const DEFAULT_LOCAL_RULES: LocalRules = {
  boxCricket: null,
  netCatchOut: false,
  minusRunsPerWicket: 0,
  retireAtRuns: null,
};

export type MatchPreset = "T10" | "T20" | "ODI" | "CUSTOM";

export function presetRules(preset: MatchPreset, customOvers = 8, overrides: Partial<MatchRules> = {}): MatchRules {
  const overs = preset === "T10" ? 10 : preset === "T20" ? 20 : preset === "ODI" ? 50 : customOvers;
  return {
    oversPerInnings: overs,
    ballsPerOver: 6,
    maxOversPerBowler: null,
    playersPerSide: 11,
    powerplayOvers: preset === "T20" ? 6 : preset === "ODI" ? 10 : preset === "T10" ? 2 : 0,
    lastManStands: false,
    extras: { ...DEFAULT_EXTRAS },
    local: { ...DEFAULT_LOCAL_RULES },
    ...overrides,
  };
}

/**
 * Puff Ball Gully cricket: single batter, any contact with the bat = 1 run, 4 allowed,
 * 6 = OUT, one-hand wall catch / body hit / stumped are out, wides score.
 */
export function gullyPuffRules(overs: number, playersPerSide: number, overrides: Partial<MatchRules> = {}): MatchRules {
  return {
    oversPerInnings: overs,
    ballsPerOver: 6,
    maxOversPerBowler: null,
    playersPerSide,
    powerplayOvers: 0,
    lastManStands: false,
    singleBatter: true,
    sixIsOut: true,
    modeName: "Puff Ball Gully",
    extras: { ...DEFAULT_EXTRAS, noBallRuns: 1, freeHitOnNoBall: false, byesAllowed: false, legByesAllowed: false },
    local: { ...DEFAULT_LOCAL_RULES },
    ...overrides,
  };
}

export function bowlerQuota(rules: MatchRules): number {
  if (rules.maxOversPerBowler && rules.maxOversPerBowler > 0) return rules.maxOversPerBowler;
  return Math.max(1, Math.ceil(rules.oversPerInnings / 5));
}

// ── Setup ────────────────────────────────────────────────────────────────────

export interface PlayerRef {
  id: string;
  name: string;
  /** Linked Innings account — career stats are recorded for this user */
  userId?: string;
  isCaptain?: boolean;
  isWicketKeeper?: boolean;
}

export interface TeamSetup {
  id: string;
  name: string;
  shortName: string;
  /** Team logo (hosted https URL only, never inline data) and colour, shown on scorecards. */
  logoUrl?: string;
  color?: string;
  players: PlayerRef[];
}

export type BallKind = "TENNIS" | "HARD" | "TAPE" | "PUFF";

export interface MatchSetup {
  matchId: string;
  title: string;
  /** Ball used — drives the theme colour; PUFF uses Puff Ball Gully rules. */
  ballType?: BallKind;
  rules: MatchRules;
  teamA: TeamSetup;
  teamB: TeamSetup;
  toss: { winnerTeamId: string; decision: "BAT" | "BOWL" };
}

// ── Events (the only inputs to the state machine) ────────────────────────────

export interface StartInningsEvent {
  kind: "START_INNINGS";
  strikerId: string;
  /** Omitted / null in single-batter (gully) mode. */
  nonStrikerId?: string | null;
  bowlerId: string;
}

export interface DeliveryEvent {
  kind: "DELIVERY";
  /** Runs off the bat (0–7). On a wide this must be 0. */
  batRuns: number;
  extra: ExtraType;
  /** Runs completed on a wide / bye / leg-bye (on top of the automatic penalty). */
  extraRuns?: number;
  /** Ball went straight into the boundary/net (box cricket scoring). */
  directBoundary?: boolean;
  wicket?: {
    type: DismissalType;
    playerOutId: string;
    fielderId?: string;
    /** Null when no batters remain (innings will end). */
    nextBatterId: string | null;
  };
}

export interface SetBowlerEvent {
  kind: "SET_BOWLER";
  bowlerId: string;
}

export interface SwapStrikeEvent {
  kind: "SWAP_STRIKE";
}

export interface ReplaceBatterEvent {
  kind: "REPLACE_BATTER";
  /** Retired hurt etc. — outgoing batter is NOT out. */
  outgoingId: string;
  incomingId: string;
}

export interface PenaltyRunsEvent {
  kind: "PENALTY_RUNS";
  runs: number;
  /** Penalty awarded to the batting side (true) or the fielding side's next innings (false). */
  toBattingSide: boolean;
}

export interface EndInningsEvent {
  kind: "END_INNINGS";
  reason: "DECLARED" | "ABANDONED";
}

/**
 * Rain / lost time: cut the overs of the current match.
 * In the 1st innings both sides get `overs`. In the 2nd innings (or at the break) the chase gets `overs`
 * and a revised target: `target` when given (e.g. from an official DLS sheet), otherwise the
 * average run-rate method: first-innings runs × chase overs ÷ first-innings overs, + 1.
 */
export interface ReduceOversEvent {
  kind: "REDUCE_OVERS";
  overs: number;
  target?: number | null;
}

/** After a tied match: play a super over (repeatable) or accept the tie. */
export interface TieDecisionEvent {
  kind: "SUPER_OVER" | "ACCEPT_TIE";
}

export type ScoringEvent =
  | StartInningsEvent
  | DeliveryEvent
  | SetBowlerEvent
  | SwapStrikeEvent
  | ReplaceBatterEvent
  | PenaltyRunsEvent
  | EndInningsEvent
  | ReduceOversEvent
  | TieDecisionEvent;

// ── State ────────────────────────────────────────────────────────────────────

export interface BatterFigures {
  id: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dots: number;
  isOut: boolean;
  isRetired: boolean;
  dismissal: string | null;
  orderIndex: number;
}

export interface BowlerFigures {
  id: string;
  name: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  maidens: number;
  wides: number;
  noBalls: number;
  dots: number;
  fours: number;
  sixes: number;
}

export interface BallRecord {
  sequence: number;
  overNumber: number; // 0-based
  ballInOver: number; // 1-based legal-ball index within the over (extras share the next legal index)
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  batRuns: number;
  extra: ExtraType;
  extraRuns: number;
  totalRuns: number;
  isLegal: boolean;
  isBoundary: boolean;
  isFreeHit: boolean;
  isWicket: boolean;
  dismissal: DeliveryEvent["wicket"] | null;
  /** Short label for the over timeline, e.g. "4", "W", "1wd", "nb+2" */
  label: string;
  endsOver: boolean;
}

export interface FallOfWicket {
  wicket: number;
  runs: number;
  overs: string;
  playerId: string;
}

export interface InningsState {
  number: number;
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number; penalty: number };
  batters: Record<string, BatterFigures>;
  bowlers: Record<string, BowlerFigures>;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  previousOverBowlerId: string | null;
  balls: BallRecord[];
  fallOfWickets: FallOfWicket[];
  partnership: { runs: number; balls: number };
  freeHitPending: boolean;
  target: number | null;
  isComplete: boolean;
  completionReason: "ALL_OUT" | "OVERS" | "TARGET" | "DECLARED" | "ABANDONED" | null;
  /** Super over innings: 1 over, 2 wickets. Undefined for normal innings. */
  maxBalls?: number;
  wicketLimit?: number;
  isSuperOver?: boolean;
  /** Target changed by the rain rule (shown as "Revised target"). */
  revisedTarget?: boolean;
  /** Runs conceded by the current bowler in the current over (for maiden detection). */
  currentOverBowlerRuns: number;
}

export type MatchPhase = "AWAITING_OPENERS" | "IN_PLAY" | "AWAITING_BOWLER" | "AWAITING_BATTER" | "INNINGS_BREAK" | "TIE_DECISION" | "COMPLETED";

export interface MatchResult {
  type: "WIN" | "TIE" | "NO_RESULT";
  winnerTeamId: string | null;
  margin: { runs?: number; wickets?: number; ballsRemaining?: number } | null;
  summary: string;
}

export interface MatchState {
  setup: MatchSetup;
  innings: InningsState[];
  currentInningsIndex: number;
  phase: MatchPhase;
  result: MatchResult | null;
  /** Count of events applied (for sync / optimistic concurrency). */
  version: number;
  /** Balls per innings after a rain cut in the 1st innings (both sides get the same). */
  reducedBalls?: number;
  lastError: string | null;
}

export class ScoringError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScoringError";
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

export function formatOvers(legalBalls: number, ballsPerOver = 6): string {
  return `${Math.floor(legalBalls / ballsPerOver)}.${legalBalls % ballsPerOver}`;
}

/** Cricket overs as a true decimal for rate maths (6.4 overs → 6.667). */
export function oversAsDecimal(legalBalls: number, ballsPerOver = 6): number {
  return legalBalls / ballsPerOver;
}

export function runRate(runs: number, legalBalls: number, ballsPerOver = 6): number {
  if (legalBalls === 0) return 0;
  return runs / oversAsDecimal(legalBalls, ballsPerOver);
}

export function strikeRate(runs: number, balls: number): number {
  return balls === 0 ? 0 : (runs / balls) * 100;
}

export function economy(runs: number, legalBalls: number, ballsPerOver = 6): number {
  return runRate(runs, legalBalls, ballsPerOver);
}

function teamById(setup: MatchSetup, id: string): TeamSetup {
  if (setup.teamA.id === id) return setup.teamA;
  if (setup.teamB.id === id) return setup.teamB;
  throw new ScoringError(`Unknown team ${id}`);
}

function playerName(team: TeamSetup, id: string): string {
  const p = team.players.find((x) => x.id === id);
  if (!p) throw new ScoringError(`Player ${id} is not in ${team.name}`);
  return p.name;
}

function emptyBatter(id: string, name: string, orderIndex: number): BatterFigures {
  return { id, name, runs: 0, balls: 0, fours: 0, sixes: 0, dots: 0, isOut: false, isRetired: false, dismissal: null, orderIndex };
}

function emptyBowler(id: string, name: string): BowlerFigures {
  return { id, name, legalBalls: 0, runs: 0, wickets: 0, maidens: 0, wides: 0, noBalls: 0, dots: 0, fours: 0, sixes: 0 };
}

function battingFirstTeamId(setup: MatchSetup): string {
  const { winnerTeamId, decision } = setup.toss;
  const other = winnerTeamId === setup.teamA.id ? setup.teamB.id : setup.teamA.id;
  return decision === "BAT" ? winnerTeamId : other;
}

function newInnings(setup: MatchSetup, number: number, target: number | null): InningsState {
  const firstBat = battingFirstTeamId(setup);
  const firstBowl = firstBat === setup.teamA.id ? setup.teamB.id : setup.teamA.id;
  const odd = number % 2 === 1;
  return {
    number,
    battingTeamId: odd ? firstBat : firstBowl,
    bowlingTeamId: odd ? firstBowl : firstBat,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 },
    batters: {},
    bowlers: {},
    strikerId: null,
    nonStrikerId: null,
    bowlerId: null,
    previousOverBowlerId: null,
    balls: [],
    fallOfWickets: [],
    partnership: { runs: 0, balls: 0 },
    freeHitPending: false,
    target,
    isComplete: false,
    completionReason: null,
    currentOverBowlerRuns: 0,
  };
}

export function createInitialState(setup: MatchSetup): MatchState {
  validateSetup(setup);
  return {
    setup,
    innings: [newInnings(setup, 1, null)],
    currentInningsIndex: 0,
    phase: "AWAITING_OPENERS",
    result: null,
    version: 0,
    lastError: null,
  };
}

export function validateSetup(setup: MatchSetup): void {
  const r = setup.rules;
  if (r.oversPerInnings < 1 || r.oversPerInnings > 100) throw new ScoringError("Overs per innings must be 1–100");
  if (r.ballsPerOver < 1 || r.ballsPerOver > 10) throw new ScoringError("Balls per over must be 1–10");
  if (r.playersPerSide < 2 || r.playersPerSide > 15) throw new ScoringError("Players per side must be 2–15");
  if (setup.teamA.id === setup.teamB.id) throw new ScoringError("Teams must be different");
  for (const t of [setup.teamA, setup.teamB]) {
    if (t.players.length < 2) throw new ScoringError(`${t.name} needs at least 2 players`);
    const ids = new Set(t.players.map((p) => p.id));
    if (ids.size !== t.players.length) throw new ScoringError(`${t.name} has duplicate player ids`);
  }
  if (![setup.teamA.id, setup.teamB.id].includes(setup.toss.winnerTeamId)) throw new ScoringError("Toss winner must be one of the teams");
}

/** Wickets that end the innings: one fewer than batters available (or all, with last-man-stands). */
export function maxWickets(state: MatchState, inn: InningsState): number {
  if (inn.wicketLimit !== undefined) return inn.wicketLimit;
  const team = teamById(state.setup, inn.battingTeamId);
  const available = Math.min(state.setup.rules.playersPerSide, team.players.length);
  // Single-batter (gully) mode: every player bats until out.
  return state.setup.rules.lastManStands || state.setup.rules.singleBatter ? available : available - 1;
}

export function currentInnings(state: MatchState): InningsState {
  return state.innings[state.currentInningsIndex];
}

/** Batters from the batting side who have not yet batted (or retired hurt and may return). */
export function availableBatters(state: MatchState): PlayerRef[] {
  const inn = currentInnings(state);
  const team = teamById(state.setup, inn.battingTeamId);
  return team.players.filter((p) => {
    if (p.id === inn.strikerId || p.id === inn.nonStrikerId) return false;
    const b = inn.batters[p.id];
    if (!b) return true;
    return b.isRetired && !b.isOut;
  });
}

export interface BowlerEligibility {
  player: PlayerRef;
  oversBowled: string;
  eligible: boolean;
  reason: string | null;
}

export function bowlerOptions(state: MatchState): BowlerEligibility[] {
  const inn = currentInnings(state);
  const team = teamById(state.setup, inn.bowlingTeamId);
  const quota = inn.isSuperOver ? 1 : bowlerQuota(state.setup.rules);
  const bpo = state.setup.rules.ballsPerOver;
  return team.players.map((p) => {
    const fig = inn.bowlers[p.id];
    const balls = fig?.legalBalls ?? 0;
    let reason: string | null = null;
    if (p.id === inn.previousOverBowlerId) reason = "Bowled the previous over";
    else if (balls >= quota * bpo) reason = `Quota reached (${quota} ov)`;
    return { player: p, oversBowled: formatOvers(balls, bpo), eligible: reason === null, reason };
  });
}

export function isPowerplay(state: MatchState): boolean {
  const inn = currentInnings(state);
  const pp = state.setup.rules.powerplayOvers;
  return pp > 0 && inn.legalBalls < pp * state.setup.rules.ballsPerOver;
}

// ── Derived broadcast metrics ────────────────────────────────────────────────

export interface ScoreboardView {
  battingTeam: TeamSetup;
  bowlingTeam: TeamSetup;
  runs: number;
  wickets: number;
  overs: string;
  maxOvers: number;
  crr: number;
  projected: number;
  target: number | null;
  required: { runs: number; balls: number; rrr: number } | null;
  striker: BatterFigures | null;
  nonStriker: BatterFigures | null;
  bowler: BowlerFigures | null;
  thisOver: BallRecord[];
  partnership: { runs: number; balls: number };
  extrasTotal: number;
  freeHit: boolean;
  powerplay: boolean;
}

export function scoreboard(state: MatchState): ScoreboardView {
  const inn = currentInnings(state);
  const { ballsPerOver: bpo, oversPerInnings } = state.setup.rules;
  const crr = runRate(inn.runs, inn.legalBalls, bpo);
  const totalBalls = inn.maxBalls ?? oversPerInnings * bpo;
  const remaining = Math.max(0, totalBalls - inn.legalBalls);
  const projected = inn.legalBalls === 0 ? 0 : Math.round(inn.runs + crr * (remaining / bpo));
  let required: ScoreboardView["required"] = null;
  if (inn.target !== null) {
    const runsNeeded = Math.max(0, inn.target - inn.runs);
    required = { runs: runsNeeded, balls: remaining, rrr: remaining === 0 ? 0 : (runsNeeded / remaining) * bpo };
  }
  const currentOver = Math.floor(inn.legalBalls / bpo);
  const lastBall = inn.balls[inn.balls.length - 1];
  // Show the just-completed over until the first ball of the next one is bowled.
  const showOver = lastBall && lastBall.endsOver ? lastBall.overNumber : currentOver;
  const thisOver = inn.balls.filter((b) => b.overNumber === showOver);
  return {
    battingTeam: teamById(state.setup, inn.battingTeamId),
    bowlingTeam: teamById(state.setup, inn.bowlingTeamId),
    runs: inn.runs,
    wickets: inn.wickets,
    overs: formatOvers(inn.legalBalls, bpo),
    maxOvers: totalBalls / bpo,
    crr,
    projected,
    target: inn.target,
    required,
    striker: inn.strikerId ? inn.batters[inn.strikerId] ?? null : null,
    nonStriker: inn.nonStrikerId ? inn.batters[inn.nonStrikerId] ?? null : null,
    bowler: inn.bowlerId ? inn.bowlers[inn.bowlerId] ?? null : null,
    thisOver,
    partnership: inn.partnership,
    extrasTotal: inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes + inn.extras.penalty,
    freeHit: inn.freeHitPending,
    powerplay: isPowerplay(state),
  };
}

// ── Reducer ──────────────────────────────────────────────────────────────────

/** Structural clone that is cheap enough for per-ball use and keeps the reducer pure. */
function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function swap(inn: InningsState): void {
  const s = inn.strikerId;
  inn.strikerId = inn.nonStrikerId;
  inn.nonStrikerId = s;
}

function ensureBatter(state: MatchState, inn: InningsState, id: string): BatterFigures {
  if (!inn.batters[id]) {
    const team = teamById(state.setup, inn.battingTeamId);
    const order = Object.keys(inn.batters).length;
    inn.batters[id] = emptyBatter(id, playerName(team, id), order);
  } else if (inn.batters[id].isRetired && !inn.batters[id].isOut) {
    inn.batters[id].isRetired = false; // returning retired-hurt batter
  }
  return inn.batters[id];
}

function ensureBowler(state: MatchState, inn: InningsState, id: string): BowlerFigures {
  if (!inn.bowlers[id]) {
    const team = teamById(state.setup, inn.bowlingTeamId);
    inn.bowlers[id] = emptyBowler(id, playerName(team, id));
  }
  return inn.bowlers[id];
}

const BOWLER_CREDITED: ReadonlySet<DismissalType> = new Set(["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET", "NET_CATCH", "BODY_HIT", "WALL_CATCH", "SIX_OUT"]);
const GULLY_ONLY: ReadonlySet<DismissalType> = new Set(["BODY_HIT", "WALL_CATCH", "SIX_OUT"]);
const FREE_HIT_ALLOWED: ReadonlySet<DismissalType> = new Set(["RUN_OUT", "OBSTRUCTING_FIELD", "RETIRED_OUT", "RETIRED_HURT"]);

function dismissalText(w: NonNullable<DeliveryEvent["wicket"]>, bowlerName: string, fielderName: string | null): string {
  switch (w.type) {
    case "BOWLED":
      return `b ${bowlerName}`;
    case "CAUGHT":
      return fielderName && fielderName !== bowlerName ? `c ${fielderName} b ${bowlerName}` : `c & b ${bowlerName}`;
    case "LBW":
      return `lbw b ${bowlerName}`;
    case "STUMPED":
      return `st ${fielderName ?? "†"} b ${bowlerName}`;
    case "HIT_WICKET":
      return `hit wicket b ${bowlerName}`;
    case "RUN_OUT":
      return fielderName ? `run out (${fielderName})` : "run out";
    case "NET_CATCH":
      return `net catch b ${bowlerName}`;
    case "RETIRED_OUT":
      return "retired out";
    case "RETIRED_HURT":
      return "retired hurt";
    case "OBSTRUCTING_FIELD":
      return "obstructing the field";
    case "BODY_HIT":
      return `body hit b ${bowlerName}`;
    case "WALL_CATCH":
      return fielderName ? `wall catch ${fielderName} b ${bowlerName}` : `wall catch b ${bowlerName}`;
    case "SIX_OUT":
      return `hit six (out) b ${bowlerName}`;
  }
}

function ballLabel(extra: ExtraType, batRuns: number, extraRuns: number, isWicket: boolean, isBoundary: boolean): string {
  let base: string;
  switch (extra) {
    case "WIDE":
      base = extraRuns > 0 ? `${extraRuns + 1}wd` : "wd";
      break;
    case "NO_BALL":
      base = batRuns > 0 ? `nb+${batRuns}` : "nb";
      break;
    case "BYE":
      base = `${extraRuns}b`;
      break;
    case "LEG_BYE":
      base = `${extraRuns}lb`;
      break;
    default:
      base = isBoundary ? String(batRuns) : batRuns === 0 ? "•" : String(batRuns);
  }
  if (isWicket) return extra === "NONE" && batRuns === 0 ? "W" : `${base}+W`;
  return base;
}

function checkInningsEnd(state: MatchState, inn: InningsState): void {
  const { oversPerInnings, ballsPerOver } = state.setup.rules;
  if (inn.target !== null && inn.runs >= inn.target) {
    inn.isComplete = true;
    inn.completionReason = "TARGET";
  } else if (inn.wickets >= maxWickets(state, inn)) {
    inn.isComplete = true;
    inn.completionReason = "ALL_OUT";
  } else if (inn.legalBalls >= (inn.maxBalls ?? oversPerInnings * ballsPerOver)) {
    inn.isComplete = true;
    inn.completionReason = "OVERS";
  }
}

/** New super-over innings. The side that batted second in the previous pair bats first. */
function superOverInnings(state: MatchState, number: number, target: number | null): InningsState {
  const prev = state.innings[state.innings.length - 1];
  const base = newInnings(state.setup, number, target);
  const firstOfPair = number % 2 === 1;
  const battingTeamId = firstOfPair ? prev.battingTeamId : prev.bowlingTeamId;
  const bowlingTeamId = battingTeamId === state.setup.teamA.id ? state.setup.teamB.id : state.setup.teamA.id;
  return { ...base, battingTeamId, bowlingTeamId, maxBalls: state.setup.rules.ballsPerOver, wicketLimit: 2, isSuperOver: true };
}

function superOverResult(state: MatchState): MatchResult | null {
  const n = state.innings.length;
  const a = state.innings[n - 2];
  const b = state.innings[n - 1];
  if (b.runs === a.runs) return null;
  const winner = b.runs > a.runs ? b.battingTeamId : a.battingTeamId;
  const t = teamById(state.setup, winner);
  const count = (n - 2) / 2;
  return { type: "WIN", winnerTeamId: winner, margin: null, summary: `${t.name} won the ${count > 1 ? `${ordinal(count)} ` : ""}Super Over` };
}

function ordinal(n: number): string {
  return n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

function computeResult(state: MatchState): MatchResult {
  const [first, second] = state.innings;
  const t1 = teamById(state.setup, first.battingTeamId);
  const t2 = teamById(state.setup, second.battingTeamId);
  const totalBalls = second.maxBalls ?? state.setup.rules.oversPerInnings * state.setup.rules.ballsPerOver;
  if (second.completionReason === "ABANDONED" && second.target !== null && second.runs < second.target) {
    return { type: "NO_RESULT", winnerTeamId: null, margin: null, summary: "No result" };
  }
  // Rain rule: the chase is judged against the revised target, not the first-innings score
  const par = second.revisedTarget && second.target !== null ? second.target - 1 : first.runs;
  const rain = second.revisedTarget ? " (rain rule)" : "";
  if (second.runs > par) {
    const wickets = Math.max(1, maxWickets(state, second) - second.wickets);
    const ballsRemaining = totalBalls - second.legalBalls;
    return {
      type: "WIN",
      winnerTeamId: t2.id,
      margin: { wickets, ballsRemaining },
      summary: `${t2.name} won by ${wickets} wicket${wickets === 1 ? "" : "s"}${ballsRemaining > 0 ? ` (${ballsRemaining} ball${ballsRemaining === 1 ? "" : "s"} left)` : ""}${rain}`,
    };
  }
  if (second.runs < par) {
    const runs = par - second.runs;
    return { type: "WIN", winnerTeamId: t1.id, margin: { runs }, summary: `${t1.name} won by ${runs} run${runs === 1 ? "" : "s"}${rain}` };
  }
  return { type: "TIE", winnerTeamId: null, margin: null, summary: `Match tied${rain}` };
}

function advanceAfterInnings(state: MatchState): void {
  const inn = currentInnings(state);
  if (!inn.isComplete) return;
  const idx = state.currentInningsIndex;
  if (idx === 0) {
    state.phase = "INNINGS_BREAK";
    const second = newInnings(state.setup, 2, inn.runs + 1);
    if (state.reducedBalls) second.maxBalls = state.reducedBalls;
    state.innings.push(second);
    state.currentInningsIndex = 1;
  } else if (idx === 1) {
    const result = computeResult(state);
    if (result.type === "TIE") {
      state.phase = "TIE_DECISION";
    } else {
      state.phase = "COMPLETED";
      state.result = result;
    }
  } else if (idx % 2 === 0) {
    // First half of a super over done → second half chases.
    state.phase = "INNINGS_BREAK";
    state.innings.push(superOverInnings(state, idx + 2, inn.runs + 1));
    state.currentInningsIndex = idx + 1;
  } else {
    const result = superOverResult(state);
    if (result) {
      state.phase = "COMPLETED";
      state.result = result;
    } else {
      state.phase = "TIE_DECISION";
    }
  }
}

function derivePhase(state: MatchState): void {
  if (state.phase === "COMPLETED" || state.phase === "TIE_DECISION") return;
  const inn = currentInnings(state);
  if (inn.isComplete) return;
  const single = !!state.setup.rules.singleBatter;
  if (!inn.strikerId || (!single && !inn.nonStrikerId)) {
    state.phase = inn.balls.length === 0 && Object.keys(inn.batters).length === 0 ? (state.currentInningsIndex > 0 ? "INNINGS_BREAK" : "AWAITING_OPENERS") : "AWAITING_BATTER";
  } else if (!inn.bowlerId) {
    state.phase = "AWAITING_BOWLER";
  } else {
    state.phase = "IN_PLAY";
  }
}

function applyDelivery(state: MatchState, inn: InningsState, ev: DeliveryEvent): void {
  const { rules } = state.setup;
  const ex = rules.extras;
  const single = !!rules.singleBatter;
  if (state.phase !== "IN_PLAY" || !inn.strikerId || (!single && !inn.nonStrikerId) || !inn.bowlerId) {
    throw new ScoringError(state.phase === "AWAITING_BOWLER" ? "Select the bowler for the new over" : "Batters and bowler must be set before a delivery");
  }
  if (!Number.isInteger(ev.batRuns) || ev.batRuns < 0 || ev.batRuns > 7) throw new ScoringError("Bat runs must be 0–7");
  const extraRuns = ev.extraRuns ?? 0;
  if (!Number.isInteger(extraRuns) || extraRuns < 0 || extraRuns > 7) throw new ScoringError("Extra runs must be 0–7");
  if (ev.extra === "WIDE" && ev.batRuns > 0) throw new ScoringError("A wide cannot have runs off the bat");
  if (single && ![0, 1, 4].includes(ev.batRuns)) throw new ScoringError("Gully mode: only 0, 1 (touch) or 4 can be scored off the bat");
  if (single && (ev.extraRuns ?? 0) > 0) throw new ScoringError("Gully mode: no runs are taken on extras");
  if ((ev.extra === "BYE" || ev.extra === "LEG_BYE") && ev.batRuns > 0) throw new ScoringError("Byes / leg-byes cannot have runs off the bat");
  if (ev.extra === "BYE" && !ex.byesAllowed) throw new ScoringError("Byes are disabled for this match");
  if (ev.extra === "LEG_BYE" && !ex.legByesAllowed) throw new ScoringError("Leg-byes are disabled for this match");

  const isFreeHit = inn.freeHitPending;
  const w = ev.wicket;
  if (w) {
    if (w.playerOutId !== inn.strikerId && w.playerOutId !== inn.nonStrikerId) throw new ScoringError("Dismissed player must be at the crease");
    if (isFreeHit && !FREE_HIT_ALLOWED.has(w.type)) throw new ScoringError("Only a run-out is possible on a free hit");
    if (ev.extra === "NO_BALL" && !FREE_HIT_ALLOWED.has(w.type)) throw new ScoringError("Only a run-out is possible on a no-ball");
    if (ev.extra === "WIDE" && !(FREE_HIT_ALLOWED.has(w.type) || w.type === "STUMPED" || w.type === "HIT_WICKET")) {
      throw new ScoringError("On a wide only stumped, hit wicket or run-out is possible");
    }
    if (w.type === "NET_CATCH" && !rules.local.netCatchOut) throw new ScoringError("Net catch is not enabled for this match");
    if (GULLY_ONLY.has(w.type) && !single) throw new ScoringError("This dismissal is only available in Puff Ball Gully mode");
    if (w.type === "SIX_OUT" && !rules.sixIsOut) throw new ScoringError("Six-is-out is not enabled for this match");
    if (w.type === "SIX_OUT" && (ev.extra !== "NONE" || ev.batRuns !== 0)) throw new ScoringError("A six-out scores no runs");
    if (w.type !== "RUN_OUT" && w.type !== "RETIRED_HURT" && w.type !== "RETIRED_OUT" && w.type !== "OBSTRUCTING_FIELD" && w.playerOutId !== inn.strikerId) {
      throw new ScoringError("Only the striker can be dismissed this way");
    }
  }

  const striker = ensureBatter(state, inn, inn.strikerId);
  const bowler = ensureBowler(state, inn, inn.bowlerId);
  const bpo = rules.ballsPerOver;

  // Box cricket: direct net/boundary hit overrides the bat runs.
  let batRuns = ev.batRuns;
  if (ev.directBoundary && rules.local.boxCricket) batRuns = rules.local.boxCricket.directBoundaryRuns;

  const isLegal = !((ev.extra === "WIDE" && ex.wideReball) || (ev.extra === "NO_BALL" && ex.noBallReball));
  const isBoundary = (batRuns === 4 || batRuns === 6) && ev.extra !== "WIDE" && !ev.directBoundary;

  let total = 0;
  let bowlerRuns = 0;
  let ranRuns = 0; // runs physically completed — drives strike rotation

  switch (ev.extra) {
    case "WIDE": {
      const pen = ex.wideRuns + extraRuns;
      total = pen;
      bowlerRuns = pen;
      inn.extras.wides += pen;
      bowler.wides += 1;
      ranRuns = extraRuns;
      break;
    }
    case "NO_BALL": {
      total = ex.noBallRuns + batRuns + extraRuns;
      bowlerRuns = ex.noBallRuns + batRuns;
      inn.extras.noBalls += ex.noBallRuns;
      inn.extras.byes += extraRuns;
      bowler.noBalls += 1;
      striker.runs += batRuns;
      striker.balls += 1; // a no-ball counts as a ball faced
      if (batRuns === 4 && isBoundary) striker.fours += 1;
      if (batRuns === 6 && isBoundary) striker.sixes += 1;
      ranRuns = isBoundary ? 0 : batRuns + extraRuns;
      break;
    }
    case "BYE":
    case "LEG_BYE": {
      total = extraRuns;
      if (ev.extra === "BYE") inn.extras.byes += extraRuns;
      else inn.extras.legByes += extraRuns;
      striker.balls += 1;
      striker.dots += 1;
      ranRuns = extraRuns === 4 ? 0 : extraRuns;
      break;
    }
    default: {
      total = batRuns;
      bowlerRuns = batRuns;
      striker.runs += batRuns;
      striker.balls += 1;
      if (batRuns === 0) striker.dots += 1;
      if (batRuns === 4 && isBoundary) striker.fours += 1;
      if (batRuns === 6 && isBoundary) striker.sixes += 1;
      ranRuns = isBoundary || ev.directBoundary ? 0 : batRuns;
    }
  }

  bowler.runs += bowlerRuns;
  if (isBoundary && batRuns === 4) bowler.fours += 1;
  if (isBoundary && batRuns === 6) bowler.sixes += 1;
  if (isLegal) {
    bowler.legalBalls += 1;
    if (bowlerRuns === 0) bowler.dots += 1;
  }
  inn.currentOverBowlerRuns += bowlerRuns;
  inn.runs += total;
  inn.partnership.runs += total;
  if (isLegal) inn.partnership.balls += 1;

  const overNumber = Math.floor(inn.legalBalls / bpo);
  if (isLegal) inn.legalBalls += 1;
  const ballInOver = isLegal ? ((inn.legalBalls - 1) % bpo) + 1 : (inn.legalBalls % bpo) + 1;

  const record: BallRecord = {
    sequence: inn.balls.length + 1,
    overNumber,
    ballInOver,
    strikerId: inn.strikerId,
    nonStrikerId: inn.nonStrikerId ?? "",
    bowlerId: inn.bowlerId,
    batRuns,
    extra: ev.extra,
    extraRuns,
    totalRuns: total,
    isLegal,
    isBoundary,
    isFreeHit,
    isWicket: !!w,
    dismissal: w ?? null,
    label: w?.type === "SIX_OUT" ? "6W" : ballLabel(ev.extra, batRuns, extraRuns, !!w, isBoundary),
    endsOver: false,
  };

  // Strike rotation for runs completed.
  if (!single && ranRuns % 2 === 1) swap(inn);

  // Wicket handling.
  if (w) {
    const out = ensureBatter(state, inn, w.playerOutId);
    const isRetiredHurt = w.type === "RETIRED_HURT";
    const fielderTeam = teamById(state.setup, inn.bowlingTeamId);
    const fielderName = w.fielderId ? fielderTeam.players.find((p) => p.id === w.fielderId)?.name ?? null : null;
    if (isRetiredHurt) {
      out.isRetired = true;
      out.dismissal = "retired hurt";
    } else {
      out.isOut = true;
      out.dismissal = dismissalText(w, bowler.name, fielderName);
      inn.wickets += 1;
      if (BOWLER_CREDITED.has(w.type)) bowler.wickets += 1;
      if (rules.local.minusRunsPerWicket > 0) inn.runs -= rules.local.minusRunsPerWicket;
      inn.fallOfWickets.push({ wicket: inn.wickets, runs: inn.runs, overs: formatOvers(inn.legalBalls, bpo), playerId: out.id });
    }
    inn.partnership = { runs: 0, balls: 0 };

    // After any rotation above, the dismissed batter is at one end; the new batter takes that end.
    const outWasStrikerEnd = inn.strikerId === w.playerOutId;
    if (outWasStrikerEnd) inn.strikerId = null;
    else inn.nonStrikerId = null;

    if (w.nextBatterId) {
      const avail = availableBatters(state).some((p) => p.id === w.nextBatterId);
      if (!avail) throw new ScoringError("Incoming batter is not available");
      ensureBatter(state, inn, w.nextBatterId);
      if (outWasStrikerEnd) inn.strikerId = w.nextBatterId;
      else inn.nonStrikerId = w.nextBatterId;
      // MCC 2022 Law 18.11: after a catch the new batter is on strike.
      if (!single && (w.type === "CAUGHT" || w.type === "NET_CATCH")) {
        if (inn.nonStrikerId === w.nextBatterId) swap(inn);
      }
    } else if (!single && rules.lastManStands && inn.wickets < maxWickets(state, inn)) {
      // Last man stands — survivor bats alone; keep them on strike always.
      if (!inn.strikerId) {
        inn.strikerId = inn.nonStrikerId;
        inn.nonStrikerId = inn.strikerId;
      }
    }
  }

  // Retire-at-runs local rule.
  if (rules.local.retireAtRuns && inn.strikerId && inn.batters[inn.strikerId]?.runs >= rules.local.retireAtRuns) {
    const r = inn.batters[inn.strikerId];
    r.isRetired = true;
    r.dismissal = "retired (run cap)";
    inn.strikerId = null;
  }

  // Free hit for the next delivery.
  if (ev.extra === "NO_BALL" && ex.freeHitOnNoBall) inn.freeHitPending = true;
  else if (isLegal) inn.freeHitPending = false;
  // (A wide on a free hit keeps the free hit pending.)

  // Over completion.
  if (isLegal && inn.legalBalls % bpo === 0) {
    record.endsOver = true;
    if (inn.currentOverBowlerRuns === 0) bowler.maidens += 1;
    inn.currentOverBowlerRuns = 0;
    inn.previousOverBowlerId = inn.bowlerId;
    inn.bowlerId = null;
    if (!single && !(rules.lastManStands && (!inn.nonStrikerId || inn.nonStrikerId === inn.strikerId))) swap(inn);
  }

  inn.balls.push(record);
  checkInningsEnd(state, inn);
}

/**
 * Apply one event. Pure: never mutates `prev`. Throws ScoringError on illegal input
 * (callers should catch and surface `error.message`).
 */
export function applyEvent(prev: MatchState, ev: ScoringEvent): MatchState {
  checkPhase(prev, ev);
  return applyInPlace(clone(prev), ev);
}

function checkPhase(state: MatchState, ev: ScoringEvent): void {
  if (state.phase === "COMPLETED") throw new ScoringError("Match is complete");
  if (state.phase === "TIE_DECISION" && ev.kind !== "SUPER_OVER" && ev.kind !== "ACCEPT_TIE") {
    throw new ScoringError("The match is tied — choose a super over or end the match");
  }
}

/** Same as applyEvent but changes `state` directly (no copy). Used by replay for speed. */
function applyInPlace(state: MatchState, ev: ScoringEvent): MatchState {
  checkPhase(state, ev);
  state.lastError = null;
  let inn = currentInnings(state);
  const bpo = state.setup.rules.ballsPerOver;

  switch (ev.kind) {
    case "START_INNINGS": {
      if (inn.balls.length > 0 || Object.keys(inn.batters).length > 0) throw new ScoringError("Innings already started");
      const singleBat = !!state.setup.rules.singleBatter;
      if (!singleBat) {
        if (!ev.nonStrikerId) throw new ScoringError("Select the non-striker");
        if (ev.strikerId === ev.nonStrikerId) throw new ScoringError("Openers must be two different players");
      }
      ensureBatter(state, inn, ev.strikerId);
      if (!singleBat && ev.nonStrikerId) ensureBatter(state, inn, ev.nonStrikerId);
      ensureBowler(state, inn, ev.bowlerId);
      inn.strikerId = ev.strikerId;
      inn.nonStrikerId = singleBat ? null : ev.nonStrikerId ?? null;
      inn.bowlerId = ev.bowlerId;
      break;
    }
    case "SET_BOWLER": {
      const opt = bowlerOptions(state).find((o) => o.player.id === ev.bowlerId);
      if (!opt) throw new ScoringError("Bowler is not in the fielding side");
      if (!opt.eligible) throw new ScoringError(opt.reason ?? "Bowler not eligible");
      if (inn.bowlerId && inn.legalBalls % bpo !== 0) {
        // Mid-over change (injury): allowed, figures stay with each bowler.
      }
      ensureBowler(state, inn, ev.bowlerId);
      inn.bowlerId = ev.bowlerId;
      break;
    }
    case "SWAP_STRIKE": {
      if (state.setup.rules.singleBatter) throw new ScoringError("Only one batter at a time in this mode");
      if (!inn.strikerId || !inn.nonStrikerId) throw new ScoringError("Two batters needed to swap strike");
      swap(inn);
      break;
    }
    case "REPLACE_BATTER": {
      const at = inn.strikerId === ev.outgoingId ? "S" : inn.nonStrikerId === ev.outgoingId ? "N" : null;
      if (!at && state.setup.rules.singleBatter && inn.strikerId !== null) throw new ScoringError("A batter is already at the crease");
      if (!at && (inn.strikerId === null || inn.nonStrikerId === null)) {
        // Filling an empty crease slot (e.g. after wicket with no next batter chosen).
        if (!availableBatters(state).some((p) => p.id === ev.incomingId)) throw new ScoringError("Batter not available");
        ensureBatter(state, inn, ev.incomingId);
        if (inn.strikerId === null) inn.strikerId = ev.incomingId;
        else inn.nonStrikerId = ev.incomingId;
        break;
      }
      if (!at) throw new ScoringError("Outgoing batter is not at the crease");
      if (!availableBatters(state).some((p) => p.id === ev.incomingId)) throw new ScoringError("Batter not available");
      const outB = inn.batters[ev.outgoingId];
      outB.isRetired = true;
      outB.dismissal = "retired hurt";
      ensureBatter(state, inn, ev.incomingId);
      if (at === "S") inn.strikerId = ev.incomingId;
      else inn.nonStrikerId = ev.incomingId;
      break;
    }
    case "PENALTY_RUNS": {
      if (ev.runs <= 0) throw new ScoringError("Penalty must be positive");
      if (ev.toBattingSide) {
        inn.runs += ev.runs;
        inn.extras.penalty += ev.runs;
        checkInningsEnd(state, inn);
      }
      break;
    }
    case "SUPER_OVER": {
      if (state.phase !== "TIE_DECISION") throw new ScoringError("A super over is only possible after a tie");
      const number = state.innings.length + 1;
      state.innings.push(superOverInnings(state, number, null));
      state.currentInningsIndex = state.innings.length - 1;
      state.phase = "INNINGS_BREAK";
      break;
    }
    case "ACCEPT_TIE": {
      if (state.phase !== "TIE_DECISION") throw new ScoringError("The match is not tied");
      state.phase = "COMPLETED";
      const supers = (state.innings.length - 2) / 2;
      state.result = { type: "TIE", winnerTeamId: null, margin: null, summary: supers > 0 ? "Match tied (Super Over tied)" : "Match tied" };
      break;
    }
    case "REDUCE_OVERS": {
      const idx = state.currentInningsIndex;
      if (idx > 1 || inn.isSuperOver) throw new ScoringError("Overs can't be cut in a super over");
      const overs = Math.floor(ev.overs);
      const balls = overs * bpo;
      const limit = inn.maxBalls ?? state.setup.rules.oversPerInnings * bpo;
      if (!(overs >= 1)) throw new ScoringError("Enter at least 1 over");
      if (balls >= limit) throw new ScoringError(`The innings is already ${Math.floor(limit / bpo)} overs. Enter fewer overs.`);
      if (balls < inn.legalBalls) throw new ScoringError(`${formatOvers(inn.legalBalls, bpo)} overs are already bowled`);
      inn.maxBalls = balls;
      if (idx === 0) {
        // Both sides get the same overs; the chase target stays first-innings runs + 1
        state.reducedBalls = balls;
      } else {
        const first = state.innings[0];
        const firstBalls = first.maxBalls ?? state.setup.rules.oversPerInnings * bpo;
        const auto = Math.floor((first.runs * balls) / firstBalls) + 1;
        const t = ev.target != null ? Math.floor(ev.target) : auto;
        if (!(t >= 1)) throw new ScoringError("Enter a valid target");
        inn.target = t;
        inn.revisedTarget = true;
      }
      checkInningsEnd(state, inn);
      break;
    }
    case "END_INNINGS": {
      inn.isComplete = true;
      inn.completionReason = ev.reason;
      // Rain / bad light / abandoned: the whole match ends as a no result (1 point each in a league)
      if (ev.reason === "ABANDONED" && !inn.isSuperOver) {
        state.phase = "COMPLETED";
        state.result = { type: "NO_RESULT", winnerTeamId: null, margin: null, summary: "Match abandoned (no result)" };
      }
      break;
    }
    case "DELIVERY": {
      derivePhase(state);
      applyDelivery(state, inn, ev);
      break;
    }
  }

  inn = currentInnings(state);
  if (inn.isComplete && state.phase !== "COMPLETED" && state.phase !== "TIE_DECISION") advanceAfterInnings(state);
  derivePhase(state);
  state.version += 1;
  return state;
}

/** Replay the log once, calling `onBall` with the live state after every delivery (read-only use). */
export function replayEachBall(setup: MatchSetup, events: readonly ScoringEvent[], onBall: (state: MatchState) => void): void {
  const s = createInitialState(setup);
  for (const ev of events) {
    try {
      applyInPlace(s, clone(ev));
    } catch {
      return;
    }
    if (ev.kind === "DELIVERY") onBall(s);
  }
}

/** Deterministically rebuild state from the setup and the full event log. */
export function replay(setup: MatchSetup, events: readonly ScoringEvent[]): MatchState {
  // One working copy updated event by event: linear time, instead of copying the
  // whole match after every ball (which made long matches slow on phones).
  const s = createInitialState(setup);
  for (const ev of events) applyInPlace(s, clone(ev));
  return s;
}

/**
 * Atomic 1-tap undo: removes the last DELIVERY and every manual event logged after it
 * (bowler selection, strike swap, replacement) so the prior state is restored exactly.
 * If there is no delivery in the log, removes the last event instead.
 */
export function undoLastBall(events: readonly ScoringEvent[]): ScoringEvent[] {
  // A rain cut entered by mistake is undone on its own first
  if (events.length && events[events.length - 1].kind === "REDUCE_OVERS") return events.slice(0, -1);
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].kind === "DELIVERY") return events.slice(0, i);
  }
  return events.slice(0, Math.max(0, events.length - 1));
}

/** Convenience wrapper used by UIs: returns either the next state or an error message. */
export function tryApply(
  setup: MatchSetup,
  events: readonly ScoringEvent[],
  ev: ScoringEvent,
): { ok: true; events: ScoringEvent[]; state: MatchState } | { ok: false; error: string } {
  try {
    const state = applyEvent(replay(setup, events), ev);
    return { ok: true, events: [...events, ev], state };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// ── Quick-keypad event builders ──────────────────────────────────────────────

export const Keypad = {
  /** 5 and 7 = runs including overthrows (not boundaries) */
  runs: (n: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7): DeliveryEvent => ({ kind: "DELIVERY", batRuns: n, extra: "NONE" }),
  wide: (ran = 0): DeliveryEvent => ({ kind: "DELIVERY", batRuns: 0, extra: "WIDE", extraRuns: ran }),
  noBall: (batRuns = 0): DeliveryEvent => ({ kind: "DELIVERY", batRuns, extra: "NO_BALL" }),
  bye: (n: number): DeliveryEvent => ({ kind: "DELIVERY", batRuns: 0, extra: "BYE", extraRuns: n }),
  legBye: (n: number): DeliveryEvent => ({ kind: "DELIVERY", batRuns: 0, extra: "LEG_BYE", extraRuns: n }),
  /** Gully mode: hitting a six is out. */
  sixOut: (strikerId: string, nextBatterId: string | null): DeliveryEvent => ({
    kind: "DELIVERY",
    batRuns: 0,
    extra: "NONE",
    wicket: { type: "SIX_OUT", playerOutId: strikerId, nextBatterId },
  }),
  wicket: (type: DismissalType, playerOutId: string, nextBatterId: string | null, fielderId?: string, runsCompleted = 0): DeliveryEvent => ({
    kind: "DELIVERY",
    batRuns: runsCompleted,
    extra: "NONE",
    wicket: { type, playerOutId, nextBatterId, fielderId },
  }),
};

/** Revised target by the average run-rate method, for showing before the cut is confirmed. */
export function rainTarget(state: MatchState, overs: number): number | null {
  const first = state.innings[0];
  if (!first || state.currentInningsIndex !== 1) return null;
  const bpo = state.setup.rules.ballsPerOver;
  const firstBalls = first.maxBalls ?? state.setup.rules.oversPerInnings * bpo;
  return Math.floor((first.runs * Math.floor(overs) * bpo) / firstBalls) + 1;
}
