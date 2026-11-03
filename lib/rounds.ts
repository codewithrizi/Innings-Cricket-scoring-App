/**
 * Group rounds before the knockouts (e.g. 16 teams: 4 pools → top 2 → 2 pools → top 2 → semis + final).
 * Round 1 pools hold their teams through TournamentTeam.groupId; later rounds list them in group.teamIds.
 */
export interface RoundPlan {
  pools: number;
  advance: number;
}

export function readPlan(v: unknown): RoundPlan[] | null {
  if (!Array.isArray(v) || v.length < 2) return null;
  const out: RoundPlan[] = [];
  for (const r of v) {
    const pools = Math.floor(Number((r as RoundPlan)?.pools));
    const advance = Math.floor(Number((r as RoundPlan)?.advance));
    if (!(pools >= 1 && pools <= 16 && advance >= 1 && advance <= 8)) return null;
    out.push({ pools, advance });
  }
  return out;
}

export interface RoundLine {
  round: number;
  teams: number;
  pools: number;
  perPool: string;
  advance: number;
  through: number;
}

/** What each round looks like for `teams` teams, plus any problem with the plan. */
export function planBreakdown(teams: number, plan: RoundPlan[]): { lines: RoundLine[]; knockout: number; error: string | null } {
  const lines: RoundLine[] = [];
  let n = teams;
  let error: string | null = null;
  plan.forEach((r, i) => {
    const lo = Math.floor(n / r.pools);
    const hi = Math.ceil(n / r.pools);
    if (!error && lo < 2) error = `Round ${i + 1}: ${n} teams can't make ${r.pools} pools of at least 2.`;
    if (!error && r.advance >= lo) error = `Round ${i + 1}: top ${r.advance} would be everyone in a pool of ${lo}. Pick fewer.`;
    const through = r.pools * r.advance;
    lines.push({ round: i + 1, teams: n, pools: r.pools, perPool: lo === hi ? `${lo}` : `${lo}–${hi}`, advance: r.advance, through });
    n = through;
  });
  if (!error && n > 16) error = `${n} teams would reach the knockouts. The most is 16.`;
  if (!error && n < 2) error = "At least 2 teams must reach the knockouts.";
  return { lines, knockout: n, error };
}

export function membersOf<T extends { id: string; groupId: string | null }>(g: { id: string; round: number; teamIds: string[] }, teams: T[]): T[] {
  return g.round <= 1 ? teams.filter((t) => t.groupId === g.id) : g.teamIds.map((id) => teams.find((t) => t.id === id)).filter(Boolean) as T[];
}

export function roundName(round: number, pool: number, pools: number): string {
  const letter = String.fromCharCode(65 + pool);
  if (round <= 1) return `Pool ${letter}`;
  return pools === 1 ? `Round ${round}` : `Round ${round} · Pool ${letter}`;
}
