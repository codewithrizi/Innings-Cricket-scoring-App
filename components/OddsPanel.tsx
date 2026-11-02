import { oddsLine, overLines, sessionLines } from "@/lib/odds";
import type { MatchState } from "@/lib/scoring-engine";
import type { TeamRecord } from "@/hooks/useTeamRecords";

/** Match rate (favourite, low–high) plus over-by-over and checkpoint run lines. Shown only when switched on. */
export default function OddsPanel({ state, records }: { state: MatchState; records?: Record<string, TeamRecord> }) {
  const line = oddsLine(state, records);
  const totals = sessionLines(state);
  const overs = overLines(state);
  if (!line && totals.length === 0) return null;
  const inn = state.innings[state.currentInningsIndex];
  const { teamA, teamB, rules } = state.setup;
  const batting = teamA.id === inn.battingTeamId ? teamA : teamB;
  return (
    <div className="bg-white px-4 py-4">
      <div className="flex items-center justify-between">
        <span className="text-[16px] font-semibold text-ink">Match rates</span>
        <span className="text-[11px] text-steel-500">Worked out from the match</span>
      </div>

      {line && (
        <div className="mt-3 flex items-center gap-3">
          <span className="text-[12px] font-semibold text-steel-500">Favourite</span>
          <span className="text-[15px] font-bold text-ink">{line.favouriteShort}</span>
          <span className="flex overflow-hidden rounded-lg tabular">
            <span className="bg-[#E8F1FF] px-3 py-1.5 text-[17px] font-extrabold text-link">{line.back}</span>
            <span className="bg-[#FDECEF] px-3 py-1.5 text-[17px] font-extrabold text-leather">{line.lay}</span>
          </span>
          <span className="ml-auto text-right text-[11px] leading-tight text-steel-500 tabular">
            {teamA.shortName} {line.decimal[teamA.id].toFixed(2)}
            <br />
            {teamB.shortName} {line.decimal[teamB.id].toFixed(2)}
          </span>
        </div>
      )}

      {overs.length > 0 && (
        <>
          <p className="mt-4 text-[13px] font-semibold text-ink">Over-wise runs · {batting.shortName}</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {overs.map((o, i) => (
              <div key={o.over} className={`rounded-xl border px-2.5 py-2 text-center ${i === 0 ? "border-pitch/40 bg-pitch/[0.06]" : "border-black/10 bg-white"}`}>
                <span className="block text-[11px] text-steel-500">{i === 0 ? `This over (${o.over})` : `Over ${o.over}`}</span>
                <span className="block text-[15px] font-bold text-ink tabular">
                  {o.low}–{o.high}
                </span>
                {o.sofar !== null && <span className="block text-[10px] text-steel-500">{o.sofar} so far</span>}
              </div>
            ))}
          </div>
        </>
      )}

      {totals.length > 0 && (
        <>
          <p className="mt-4 text-[13px] font-semibold text-ink">Runs at overs · {batting.shortName}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {totals.map((s) => (
              <div key={s.over} className={`flex items-center justify-between rounded-xl border px-3 py-2 ${s.actual !== null ? "border-black/[0.06] bg-canvas" : "border-black/10 bg-white"}`}>
                <span className="text-[13px] text-steel-500">{s.over === rules.oversPerInnings ? `${s.over} ov (end)` : `${s.over} ov`}</span>
                <span className="text-[15px] font-bold text-ink tabular">{s.actual !== null ? s.actual : `${s.low}–${s.high}`}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
