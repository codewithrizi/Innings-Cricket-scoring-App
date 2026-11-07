import { replay, type MatchSetup, type ScoringEvent } from "@/lib/scoring-engine";
import { computeTournamentStats, oversText, type PlayerTotals } from "@/lib/tournament-stats";

/** One award winner, ready for a poster or a card. */
export interface Award {
  name: string;
  team: string;
  userId: string | null;
  points: number;
  /** e.g. "54 (32) · 2/18" */
  line: string;
  bat: { runs: number; balls: number; fours: number; sixes: number } | null;
  bowl: { wickets: number; runs: number; overs: string } | null;
  field: number;
}

function lineOf(p: PlayerTotals, bpo: number): Award {
  const bat = p.innings ? { runs: p.runs, balls: p.balls, fours: p.fours, sixes: p.sixes } : null;
  const bowl = p.legalBalls ? { wickets: p.wickets, runs: p.conceded, overs: oversText(p.legalBalls, bpo) } : null;
  const field = p.catches + p.stumpings + p.runOuts;
  const parts: string[] = [];
  if (bat && (bat.runs > 0 || !bowl)) parts.push(`${bat.runs}${p.notOuts && p.outs === 0 ? "*" : ""} (${bat.balls})`);
  if (bowl && (bowl.wickets > 0 || !bat || bat.runs < 10)) parts.push(`${bowl.wickets}/${bowl.runs}`);
  if (field >= 2) parts.push(`${field} ${p.catches >= field ? "catches" : "dismissals"}`);
  return { name: p.name, team: p.team, userId: p.userId, points: p.points, line: parts.join(" · ") || "Top performer", bat, bowl, field };
}

/** Player of the Match for one finished match (highest fantasy points). */
export function playerOfMatch(row: { id: string; status: string; setup: unknown; events: unknown }): Award | null {
  if (row.status !== "COMPLETED") return null;
  return matchPerformers(row, 1)[0] ?? null;
}

/** Name of the team that won this match, or null for a tie / no result. */
function winningTeam(row: { setup: unknown; events: unknown }): string | null {
  try {
    const setup = row.setup as MatchSetup;
    const st = replay(setup, row.events as ScoringEvent[]);
    const id = st.result?.type === "WIN" ? st.result.winnerTeamId : null;
    return id ? [setup.teamA, setup.teamB].find((t) => t.id === id)?.name ?? null : null;
  } catch {
    return null;
  }
}

/** Awards for a tournament or series: player, best batter and best bowler. */
export function tournamentAwards(rows: { id: string; status: string; setup: unknown; events: unknown }[]) {
  const s = computeTournamentStats(rows.filter((r) => r.status === "COMPLETED"));
  const by = (f: (p: PlayerTotals) => number) => [...s.players].sort((a, b) => f(b) - f(a))[0];
  const player = by((p) => p.points * 1000 + p.runs);
  const batter = by((p) => p.runs * 1000 + (p.balls ? 1000 - p.balls : 0));
  const bowler = by((p) => p.wickets * 10000 - p.conceded);
  const ok = (p?: PlayerTotals) => (p ? lineOf(p, s.bpo) : null);
  const summary = (p: PlayerTotals) => {
    const bits = [`${p.matches} matches`];
    if (p.runs) bits.push(`${p.runs} runs`);
    if (p.wickets) bits.push(`${p.wickets} wickets`);
    return bits.join(" · ");
  };
  return {
    matches: s.completedMatches,
    player: player && player.points > 0 ? { ...ok(player)!, line: summary(player) } : null,
    batter: batter && batter.runs > 0 ? { ...ok(batter)!, line: `${batter.runs} runs · SR ${batter.balls ? ((batter.runs * 100) / batter.balls).toFixed(1) : "0"}` } : null,
    bowler: bowler && bowler.wickets > 0 ? { ...ok(bowler)!, line: `${bowler.wickets} wickets · Econ ${bowler.legalBalls ? ((bowler.conceded * s.bpo) / bowler.legalBalls).toFixed(2) : "0"}` } : null,
  };
}

/** Stat chips for an award poster. */
export function awardChips(a: Award, focus: "all" | "bat" | "bowl" = "all"): [string, string][] {
  const out: [string, string][] = [];
  const bat = a.bat && (focus === "bat" || (focus === "all" && a.bat.balls > 0));
  const bowl = a.bowl && (focus === "bowl" || (focus === "all" && (a.bowl.wickets > 0 || !bat)));
  if (bat && a.bat) {
    out.push(["Runs", String(a.bat.runs)], ["Balls", String(a.bat.balls)]);
    if (a.bat.sixes || a.bat.fours) out.push([a.bat.sixes >= a.bat.fours ? "Sixes" : "Fours", String(a.bat.sixes >= a.bat.fours ? a.bat.sixes : a.bat.fours)]);
    if (!bowl) out.push(["Strike rate", a.bat.balls ? ((a.bat.runs * 100) / a.bat.balls).toFixed(0) : "0"]);
  }
  if (bowl && a.bowl) {
    out.push(["Wickets", `${a.bowl.wickets}/${a.bowl.runs}`]);
    out.push(["Overs", a.bowl.overs]);
  }
  if (a.field >= 2 && out.length < 4) out.push(["Catches & more", String(a.field)]);
  if (out.length < 4) out.push(["Points", String(a.points)]);
  return out.slice(0, 4);
}

/** Top performers of one match, best first (for picking a different Player of the Match). */
/**
 * Player of the Match candidates, best first. Only players of the winning team
 * (both teams after a tie or no result).
 */
export function matchPerformers(row: { id: string; status: string; setup: unknown; events: unknown }, n = 6): Award[] {
  const s = computeTournamentStats([{ ...row, status: row.status }]);
  const winner = winningTeam(row);
  return [...s.players]
    .filter((p) => !winner || p.team === winner)
    .sort((a, b) => b.points - a.points || b.runs - a.runs)
    .slice(0, n)
    .filter((p) => p.points > 0)
    .map((p) => lineOf(p, s.bpo));
}
