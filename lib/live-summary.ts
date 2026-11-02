import { formatOvers, scoreboard, type MatchState } from "./scoring-engine";
import { winProbability, type TeamPrior } from "./win-predictor";

/** Compact, list-friendly snapshot of a match stored alongside the full event log. */
export interface LiveSummary {
  status: "LIVE" | "INNINGS_BREAK" | "COMPLETED" | "UPCOMING";
  battingTeamId: string | null;
  teams: { id: string; name: string; short: string; logoUrl?: string; color?: string; runs: number | null; wickets: number | null; overs: string | null }[];
  crr: number | null;
  target: number | null;
  need: { runs: number; balls: number } | null;
  lastBalls: string[];
  winProb: Record<string, number>;
  result: string | null;
  maxOvers: number;
}

export function summarize(state: MatchState, priors?: Record<string, TeamPrior | undefined>): LiveSummary {
  const { teamA, teamB, rules } = state.setup;
  const bpo = rules.ballsPerOver;
  const started = state.innings.some((i) => i.balls.length > 0 || Object.keys(i.batters).length > 0);
  const teams = [teamA, teamB].map((t) => {
    const inn = state.innings.find((i) => i.battingTeamId === t.id && (i.balls.length > 0 || Object.keys(i.batters).length > 0));
    return { id: t.id, name: t.name, short: t.shortName, logoUrl: t.logoUrl, color: t.color, runs: inn ? inn.runs : null, wickets: inn ? inn.wickets : null, overs: inn ? formatOvers(inn.legalBalls, bpo) : null };
  });
  const sb = scoreboard(state);
  const inn = state.innings[state.currentInningsIndex];
  const status: LiveSummary["status"] = state.phase === "COMPLETED" ? "COMPLETED" : state.phase === "INNINGS_BREAK" ? "INNINGS_BREAK" : started ? "LIVE" : "UPCOMING";
  return {
    status,
    battingTeamId: status === "COMPLETED" ? null : inn.battingTeamId,
    teams,
    crr: inn.legalBalls > 0 ? Math.round(sb.crr * 100) / 100 : null,
    target: inn.target,
    need: sb.required && status === "LIVE" ? { runs: sb.required.runs, balls: sb.required.balls } : null,
    lastBalls: state.innings.flatMap((i) => i.balls).slice(-6).map((b) => b.label),
    winProb: winProbability(state, priors as Record<string, TeamPrior> | undefined),
    result: state.result?.summary ?? null,
    maxOvers: rules.oversPerInnings,
  };
}
