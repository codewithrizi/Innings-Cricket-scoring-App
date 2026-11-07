import Link from "next/link";
import { formatOvers } from "@/lib/scoring-engine";

export interface StatRow {
  matches: number;
  innings: number;
  notOuts: number;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  highScore: number;
  fifties: number;
  hundreds: number;
  ballsBowled: number;
  runsConceded: number;
  wickets: number;
  maidens: number;
  bestWickets: number;
  bestRuns: number;
  catches: number;
  runOuts: number;
  stumpings: number;
  wins: number;
}

function Cell({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-canvas px-3 py-2.5">
      <div className="text-[18px] font-extrabold tabular text-ink">{value}</div>
      <div className="text-[11px] font-semibold text-steel-500">{label}</div>
    </div>
  );
}

/** Career batting / bowling / fielding summary. */
export default function PlayerStats({ s }: { s: StatRow | null }) {
  if (!s || s.matches === 0)
    return (
      <div className="px-4 pb-4">
        <p className="text-[13px] text-steel-500">No completed matches yet. Stats appear after your first match with a linked team.</p>
        <Link href="/score" className="mt-2 inline-block text-[14px] font-semibold text-link">
          Score a match →
        </Link>
      </div>
    );
  const outs = s.innings - s.notOuts;
  const avg = outs > 0 ? (s.runs / outs).toFixed(2) : s.innings ? "∞" : "–";
  const sr = s.ballsFaced ? ((s.runs / s.ballsFaced) * 100).toFixed(1) : "–";
  const econ = s.ballsBowled ? ((s.runsConceded / s.ballsBowled) * 6).toFixed(2) : "–";
  const bowlAvg = s.wickets ? (s.runsConceded / s.wickets).toFixed(2) : "–";
  return (
    <div className="space-y-4 px-4 pb-4">
      <div>
        <p className="mb-2 text-[13px] font-bold text-ink">Batting</p>
        <div className="grid grid-cols-4 gap-2">
          <Cell label="Matches" value={s.matches} />
          <Cell label="Runs" value={s.runs} />
          <Cell label="Highest" value={s.highScore} />
          <Cell label="Average" value={avg} />
          <Cell label="Strike rate" value={sr} />
          <Cell label="4s" value={s.fours} />
          <Cell label="6s" value={s.sixes} />
          <Cell label="50s / 100s" value={`${s.fifties}/${s.hundreds}`} />
        </div>
      </div>
      <div>
        <p className="mb-2 text-[13px] font-bold text-ink">Bowling</p>
        <div className="grid grid-cols-4 gap-2">
          <Cell label="Wickets" value={s.wickets} />
          <Cell label="Overs" value={formatOvers(s.ballsBowled)} />
          <Cell label="Economy" value={econ} />
          <Cell label="Best" value={s.bestWickets ? `${s.bestWickets}/${s.bestRuns}` : "–"} />
          <Cell label="Average" value={bowlAvg} />
          <Cell label="Maidens" value={s.maidens} />
          <Cell label="Catches" value={s.catches} />
          <Cell label="Wins" value={s.wins} />
        </div>
      </div>
    </div>
  );
}
