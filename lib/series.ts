/**
 * Series rules (ICC playing conditions for bilateral and tri-series):
 * - Bilateral "best of N": the team with more wins takes the series. Once a team has more than N/2 wins
 *   the series is decided; the remaining matches are still played as dead rubbers.
 * - Ties decided by a Super Over count as a win for the Super Over winner. Ties without one,
 *   no results and abandoned matches count for nobody.
 * - Equal wins after every match is finished: series drawn (trophy shared).
 * - Tri / quad series: double round robin, the top two on the points table play the final.
 */
export type SeriesType = "BILATERAL" | "TRI" | "QUAD";

export const SERIES_TEAMS: Record<SeriesType, number> = { BILATERAL: 2, TRI: 3, QUAD: 4 };
export const SERIES_LENGTHS = [3, 5, 7] as const;

export interface SeriesMatch {
  status: string;
  winnerTeamId: string | null;
}

export interface SeriesState {
  wins: Record<string, number>;
  played: number;
  noResult: number;
  remaining: number;
  decided: boolean;
  winnerId: string | null;
  drawn: boolean;
  /** e.g. "Lions won the series 3-1", "Series level 1-1", "Lions lead 2-0" */
  headline: string;
  /** Matches left after the series was decided (dead rubbers) */
  deadRubbers: number;
}

export function seriesState(length: number, teams: { id: string; name: string }[], matches: SeriesMatch[]): SeriesState {
  const [a, b] = teams;
  const wins: Record<string, number> = { [a.id]: 0, [b.id]: 0 };
  let played = 0;
  let noResult = 0;
  for (const m of matches) {
    if (m.status !== "COMPLETED" && m.status !== "ABANDONED" && m.status !== "NO_RESULT") continue;
    played++;
    if (m.winnerTeamId && m.winnerTeamId in wins) wins[m.winnerTeamId]++;
    else noResult++;
  }
  const total = Math.max(length, matches.length);
  const remaining = Math.max(0, total - played);
  const need = Math.floor(length / 2) + 1;
  const wa = wins[a.id];
  const wb = wins[b.id];
  const lead = wa === wb ? null : wa > wb ? a : b;
  const hi = Math.max(wa, wb);
  const lo = Math.min(wa, wb);
  // Decided when one side has a majority, or when the trailing side can no longer catch up.
  const decided = hi >= need || (lead !== null && hi > lo + remaining) || remaining === 0;
  const drawn = remaining === 0 && wa === wb;
  const winnerId = decided && !drawn && lead ? lead.id : null;
  const winner = teams.find((t) => t.id === winnerId);
  let headline: string;
  if (played === 0) headline = `Best of ${length} · first to ${need} wins`;
  else if (drawn) headline = `Series drawn ${wa}-${wb}`;
  else if (winner) headline = remaining === 0 ? `${winner.name} won the series ${hi}-${lo}` : `${winner.name} have won the series (${hi}-${lo})`;
  else if (lead) headline = `${lead.name} lead ${hi}-${lo}`;
  else headline = `Series level ${wa}-${wb}`;
  let deadRubbers = 0;
  if (winnerId) {
    // count matches after the clinching one
    let x = 0;
    let y = 0;
    let clinchedAt = -1;
    matches.forEach((m, i) => {
      if (clinchedAt >= 0) return;
      if (m.winnerTeamId === a.id) x++;
      if (m.winnerTeamId === b.id) y++;
      if (Math.max(x, y) >= need) clinchedAt = i;
    });
    deadRubbers = clinchedAt >= 0 ? total - clinchedAt - 1 : 0;
  }
  return { wins, played, noResult, remaining, decided, winnerId, drawn, headline, deadRubbers };
}

/** Bilateral fixtures: N matches, hosts alternate so both sides get home games. */
export function bilateralFixtures(aId: string, bId: string, length: number): { homeTeamId: string; awayTeamId: string }[] {
  return Array.from({ length }, (_, i) => (i % 2 === 0 ? { homeTeamId: aId, awayTeamId: bId } : { homeTeamId: bId, awayTeamId: aId }));
}

export function seriesLabel(type: string | null | undefined, length: number | null | undefined): string | null {
  if (type === "BILATERAL") return `Best of ${length ?? 3} series`;
  if (type === "TRI") return "Tri-series";
  if (type === "QUAD") return "Quadrangular series";
  return null;
}
