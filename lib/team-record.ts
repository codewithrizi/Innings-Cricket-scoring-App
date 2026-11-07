import { seriesState } from "@/lib/series";

/** One tournament/series entry of a standalone team, with that event's matches. */
export interface RecordEntry {
  entryId: string;
  tournament: { id: string; title: string; status: string; seriesType: string | null; seriesLength: number | null; createdAt: Date };
  /** Approved teams of the event (needed to work out a bilateral series) */
  teams: { id: string; name: string }[];
  matches: { stage: string; status: string; resultType: string | null; winnerTeamId: string | null; homeTeamId: string | null; awayTeamId: string | null }[];
}

export interface EventRow {
  id: string;
  title: string;
  kind: "tournament" | "series";
  result: "won" | "runner-up" | "lost" | "drawn" | "playing" | "out" | "finished";
  label: string;
  played: number;
  won: number;
  lost: number;
}

export interface TeamRecord {
  matches: { played: number; won: number; lost: number; tied: number; noResult: number; winPct: number | null };
  tournaments: { played: number; won: number; runnerUp: number };
  series: { played: number; won: number; lost: number; drawn: number };
  events: EventRow[];
  /** Friendly / quick matches outside tournaments (included in the match totals above) */
  friendly?: { played: number; won: number; lost: number; recent: FriendlyRow[] };
  /** Most-played opponents with W–L */
  rivals?: { vs: string; played: number; won: number; lost: number }[];
}

export interface FriendlyRow {
  id: string;
  vs: string;
  result: "W" | "L" | "T" | "NR";
  summary: string;
  at: string;
}

const DONE = new Set(["COMPLETED", "ABANDONED"]);

/**
 * Team record across every tournament and series it entered (ICC conventions):
 * - A tie decided by a Super Over counts as a win/loss; a tie without one is a tie.
 * - No result, abandoned and walkover-less washouts count as no result (not in win %).
 * - Win % = won ÷ (played − no results) × 100.
 */
export function teamRecord(entries: RecordEntry[]): TeamRecord {
  const rec: TeamRecord = {
    matches: { played: 0, won: 0, lost: 0, tied: 0, noResult: 0, winPct: null },
    tournaments: { played: 0, won: 0, runnerUp: 0 },
    series: { played: 0, won: 0, lost: 0, drawn: 0 },
    events: [],
  };
  for (const e of [...entries].sort((a, b) => +b.tournament.createdAt - +a.tournament.createdAt)) {
    const me = e.entryId;
    const mine = e.matches.filter((m) => m.homeTeamId === me || m.awayTeamId === me);
    let w = 0;
    let l = 0;
    let p = 0;
    for (const m of mine) {
      if (!DONE.has(m.status)) continue;
      p++;
      rec.matches.played++;
      if (m.winnerTeamId) {
        if (m.winnerTeamId === me) {
          w++;
          rec.matches.won++;
        } else {
          l++;
          rec.matches.lost++;
        }
      } else if (m.resultType === "TIE") rec.matches.tied++;
      else rec.matches.noResult++;
    }
    const isSeries = !!e.tournament.seriesType;
    let result: EventRow["result"] = e.tournament.status === "COMPLETED" ? "finished" : "playing";
    let label = "";
    if (e.tournament.seriesType === "BILATERAL" && e.teams.length === 2) {
      const s = seriesState(
        e.tournament.seriesLength ?? 3,
        e.teams,
        e.matches.filter((m) => m.stage === "FRIENDLY").map((m) => ({ status: m.status, winnerTeamId: m.winnerTeamId })),
      );
      const opp = e.teams.find((t) => t.id !== me);
      const mw = s.wins[me] ?? 0;
      const ow = opp ? s.wins[opp.id] ?? 0 : 0;
      if (s.drawn) result = "drawn";
      else if (s.winnerId) result = s.winnerId === me ? "won" : "lost";
      else result = "playing";
      label = result === "won" ? `Won ${mw}-${ow}` : result === "lost" ? `Lost ${mw}-${ow}` : result === "drawn" ? `Drawn ${mw}-${ow}` : `${mw}-${ow} so far`;
    } else {
      const final = e.matches.find((m) => m.stage === "FINAL");
      const inFinal = !!final && (final.homeTeamId === me || final.awayTeamId === me);
      if (final && DONE.has(final.status) && final.winnerTeamId) {
        if (final.winnerTeamId === me) result = "won";
        else if (inFinal) result = "runner-up";
        else result = isSeries ? "lost" : "out";
      }
      label = result === "won" ? (isSeries ? "Series won" : "Champions") : result === "runner-up" ? "Runner-up" : result === "out" ? "Knocked out" : result === "lost" ? "Did not win" : result === "finished" ? "Finished" : "Playing now";
    }
    if (isSeries) {
      rec.series.played++;
      if (result === "won") rec.series.won++;
      else if (result === "lost" || result === "runner-up") rec.series.lost++;
      else if (result === "drawn") rec.series.drawn++;
    } else {
      rec.tournaments.played++;
      if (result === "won") rec.tournaments.won++;
      if (result === "runner-up") rec.tournaments.runnerUp++;
    }
    rec.events.push({ id: e.tournament.id, title: e.tournament.title, kind: isSeries ? "series" : "tournament", result, label, played: p, won: w, lost: l });
  }
  const decided = rec.matches.played - rec.matches.noResult;
  rec.matches.winPct = decided > 0 ? Math.round((rec.matches.won / decided) * 1000) / 10 : null;
  return rec;
}
