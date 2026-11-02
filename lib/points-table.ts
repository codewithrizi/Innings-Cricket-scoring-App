/**
 * Points table, Net Run Rate and fixture generation (round-robin, knockout, groups → playoffs).
 * Pure functions — shared by server pages and tests.
 */

export interface PointsConfig {
  win: number;
  tie: number;
  noResult: number;
  loss: number;
}

export const DEFAULT_POINTS: PointsConfig = { win: 2, tie: 1, noResult: 1, loss: 0 };

export interface InningsTotal {
  teamId: string;
  runs: number;
  legalBalls: number;
  allOut: boolean;
}

export interface CompletedMatch {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  resultType: "WIN" | "TIE" | "NO_RESULT" | "ABANDONED" | "WALKOVER";
  winnerTeamId: string | null;
  /** Innings in batting order. Empty for no-result/abandoned. */
  innings: InningsTotal[];
  /** Full allotted overs for the match (all-out sides are charged the full quota for NRR). */
  oversPerInnings: number;
  ballsPerOver: number;
  /** DLS-style revised target overs for the chasing side, if any. */
  revisedOvers?: number | null;
}

export interface PointsRow {
  teamId: string;
  name: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  runsFor: number;
  ballsFaced: number;
  runsAgainst: number;
  ballsBowled: number;
  /** True overs (balls ÷ balls-per-over, all-out sides charged the full quota) used for NRR */
  oversFaced: number;
  oversBowled: number;
  nrr: number;
  form: ("W" | "L" | "T" | "N")[];
}

/**
 * NRR = (runs scored / overs faced) − (runs conceded / overs bowled).
 * ICC rule: a side bowled out is deemed to have faced its full quota of overs.
 * No-result matches are excluded from NRR entirely.
 */
export function computePointsTable(
  teams: { id: string; name: string }[],
  matches: CompletedMatch[],
  pts: PointsConfig = DEFAULT_POINTS,
): PointsRow[] {
  const rows = new Map<string, PointsRow>();
  for (const t of teams) {
    rows.set(t.id, { teamId: t.id, name: t.name, played: 0, won: 0, lost: 0, tied: 0, noResult: 0, points: 0, runsFor: 0, ballsFaced: 0, runsAgainst: 0, ballsBowled: 0, oversFaced: 0, oversBowled: 0, nrr: 0, form: [] });
  }

  for (const m of matches) {
    const home = rows.get(m.homeTeamId);
    const away = rows.get(m.awayTeamId);
    if (!home || !away) continue;
    home.played++;
    away.played++;

    if (m.resultType === "NO_RESULT" || m.resultType === "ABANDONED") {
      home.noResult++;
      away.noResult++;
      home.points += pts.noResult;
      away.points += pts.noResult;
      home.form.push("N");
      away.form.push("N");
      continue;
    }
    if (m.resultType === "TIE") {
      home.tied++;
      away.tied++;
      home.points += pts.tie;
      away.points += pts.tie;
      home.form.push("T");
      away.form.push("T");
    } else {
      const winner = m.winnerTeamId === home.teamId ? home : away;
      const loser = winner === home ? away : home;
      winner.won++;
      loser.lost++;
      winner.points += pts.win;
      loser.points += pts.loss;
      winner.form.push("W");
      loser.form.push("L");
    }

    if (m.resultType === "WALKOVER") continue; // walkovers don't affect NRR

    // ICC: an all-out side is charged its full quota (the revised quota in a reduced match).
    const fullBalls = (m.revisedOvers ?? m.oversPerInnings) * m.ballsPerOver;
    for (const inn of m.innings) {
      const batting = rows.get(inn.teamId);
      const bowlingId = inn.teamId === m.homeTeamId ? m.awayTeamId : m.homeTeamId;
      const bowling = rows.get(bowlingId);
      if (!batting || !bowling) continue;
      const balls = inn.allOut ? fullBalls : inn.legalBalls;
      batting.runsFor += inn.runs;
      batting.ballsFaced += balls;
      batting.oversFaced += balls / m.ballsPerOver;
      bowling.runsAgainst += inn.runs;
      bowling.ballsBowled += balls;
      bowling.oversBowled += balls / m.ballsPerOver;
    }
  }

  for (const r of rows.values()) {
    const forRate = r.oversFaced > 0 ? r.runsFor / r.oversFaced : 0;
    const agRate = r.oversBowled > 0 ? r.runsAgainst / r.oversBowled : 0;
    r.nrr = Math.round((forRate - agRate) * 1000) / 1000;
    r.form = r.form.slice(-5);
  }

  // Head-to-head winner between two teams (for two-way ties on points and NRR)
  const h2h = (a: string, b: string): number => {
    let score = 0;
    for (const m of matches) {
      if (!((m.homeTeamId === a && m.awayTeamId === b) || (m.homeTeamId === b && m.awayTeamId === a))) continue;
      if (m.resultType !== "WIN" && m.resultType !== "WALKOVER") continue;
      if (m.winnerTeamId === a) score -= 1;
      else if (m.winnerTeamId === b) score += 1;
    }
    return score;
  };

  // Order: points, net run rate, head-to-head, wins, name
  return [...rows.values()].sort((a, b) => b.points - a.points || b.nrr - a.nrr || h2h(a.teamId, b.teamId) || b.won - a.won || a.name.localeCompare(b.name));
}

export function formatNrr(n: number): string {
  const v = Math.abs(n) < 0.0005 ? 0 : n;
  return (v >= 0 ? "+" : "") + v.toFixed(3);
}

/** "345/40.0" style figure for the NRR breakdown (true overs shown as overs.balls). */
export function runsOverOvers(runs: number, overs: number, ballsPerOver = 6): string {
  const balls = Math.round(overs * ballsPerOver);
  return `${runs}/${Math.floor(balls / ballsPerOver)}.${balls % ballsPerOver}`;
}

// ── Fixture generation ───────────────────────────────────────────────────────

export interface Fixture {
  round: number;
  homeTeamId: string;
  awayTeamId: string;
}

/** Circle-method round robin. `double` reverses home/away for the second leg. */
export function roundRobin(teamIds: string[], double = false): Fixture[] {
  const ids = [...teamIds];
  if (ids.length < 2) return [];
  const BYE = "__BYE__";
  if (ids.length % 2 === 1) ids.push(BYE);
  const n = ids.length;
  const rounds = n - 1;
  const fixtures: Fixture[] = [];
  const rot = ids.slice(1);
  for (let r = 0; r < rounds; r++) {
    const left = [ids[0], ...rot.slice(0, n / 2 - 1)];
    const right = rot.slice(n / 2 - 1).reverse();
    for (let i = 0; i < n / 2; i++) {
      const a = left[i];
      const b = right[i];
      if (a === BYE || b === BYE) continue;
      fixtures.push(r % 2 === 0 ? { round: r + 1, homeTeamId: a, awayTeamId: b } : { round: r + 1, homeTeamId: b, awayTeamId: a });
    }
    rot.unshift(rot.pop() as string);
  }
  if (double) {
    const second = fixtures.map((f) => ({ round: f.round + rounds, homeTeamId: f.awayTeamId, awayTeamId: f.homeTeamId }));
    return [...fixtures, ...second];
  }
  return fixtures;
}

export type KnockoutStage = "ROUND_OF_16" | "QUARTER_FINAL" | "SEMI_FINAL" | "FINAL";

export interface BracketSlot {
  slot: string; // "QF1", "SF2", "F"
  stage: KnockoutStage;
  homeTeamId: string | null;
  awayTeamId: string | null;
  /** Slot the winner advances to, and on which side. */
  next: { slot: string; side: "HOME" | "AWAY" } | null;
}

const STAGE_FOR_SIZE: Record<number, KnockoutStage> = { 16: "ROUND_OF_16", 8: "QUARTER_FINAL", 4: "SEMI_FINAL", 2: "FINAL" };
const PREFIX: Record<KnockoutStage, string> = { ROUND_OF_16: "R16-", QUARTER_FINAL: "QF", SEMI_FINAL: "SF", FINAL: "F" };

/**
 * Seeded single-elimination bracket. Seeds 1..n are placed so 1 and 2 can only meet in the final.
 * Teams beyond the next power of two get byes (null opponent → auto-advance).
 */
export function knockoutBracket(seededTeamIds: string[]): BracketSlot[] {
  const n = seededTeamIds.length;
  if (n < 2) return [];
  let size = 2;
  while (size < n) size *= 2;
  if (size > 16) throw new Error("Brackets support up to 16 teams");

  // Standard seeding order, e.g. size 8 → [1,8,4,5,2,7,3,6]
  let order = [1, 2];
  while (order.length < size) {
    const len = order.length * 2 + 1;
    order = order.flatMap((s) => [s, len - s]);
  }
  const seedTeam = (seed: number) => (seed <= n ? seededTeamIds[seed - 1] : null);

  const slots: BracketSlot[] = [];
  let roundSize = size;
  let roundIdx = 0;
  while (roundSize >= 2) {
    const stage = STAGE_FOR_SIZE[roundSize];
    const matchesInRound = roundSize / 2;
    for (let i = 0; i < matchesInRound; i++) {
      const slot = stage === "FINAL" ? "F" : `${PREFIX[stage]}${i + 1}`;
      const nextStage = STAGE_FOR_SIZE[roundSize / 2];
      const next = nextStage
        ? { slot: nextStage === "FINAL" ? "F" : `${PREFIX[nextStage]}${Math.floor(i / 2) + 1}`, side: (i % 2 === 0 ? "HOME" : "AWAY") as "HOME" | "AWAY" }
        : null;
      slots.push({
        slot,
        stage,
        homeTeamId: roundIdx === 0 ? seedTeam(order[i * 2]) : null,
        awayTeamId: roundIdx === 0 ? seedTeam(order[i * 2 + 1]) : null,
        next,
      });
    }
    roundSize /= 2;
    roundIdx++;
  }
  return slots;
}

/** Split teams into balanced pools using snake seeding: A B C C B A … */
export function assignGroups<T>(teams: T[], groupCount: number): T[][] {
  const groups: T[][] = Array.from({ length: Math.max(1, groupCount) }, () => []);
  teams.forEach((t, i) => {
    const cycle = Math.floor(i / groupCount);
    const pos = i % groupCount;
    groups[cycle % 2 === 0 ? pos : groupCount - 1 - pos].push(t);
  });
  return groups;
}

/**
 * Cross-over qualification from pools: with 2 groups advancing 2 each → A1 v B2, B1 v A2.
 * Returns seeded list for knockoutBracket().
 */
export function playoffSeeds(groupStandings: PointsRow[][], advancingPerGroup: number): string[] {
  const seeds: string[] = [];
  for (let pos = 0; pos < advancingPerGroup; pos++) {
    const tier = groupStandings.map((g) => g[pos]).filter(Boolean);
    tier.sort((a, b) => b.points - a.points || b.nrr - a.nrr);
    seeds.push(...tier.map((r) => r.teamId));
  }
  return seeds;
}
