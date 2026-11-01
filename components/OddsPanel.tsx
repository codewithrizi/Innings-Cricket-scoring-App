import { oddsLine, sessionLines } from "@/lib/odds";
import type { MatchState } from "@/lib/scoring-engine";
import type { TeamRecord } from "@/hooks/useTeamRecords";

/** Back/lay rate and session projections — rendered only when "Show odds" is on. */
export default function OddsPanel({ state, records }: { state: MatchState; records?: Record<string, TeamRecord> }) {
  const line = oddsLine(state, records);
  const sessions = sessionLines(state);
  if (!line && sessions.length === 0) return null;
  const inn = state.innings[state.currentInningsIndex];
  const batting = state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB;
  return (
    <div className="bg-white px-4 py-4">
      <div className="flex items-center justify-between">
        <span className="text-[16px] font-semibold text-ink">Odds</span>
        <span className="text-[11px] text-steel-500">Calculated · for information only</span>
      </div>
      {line && (
        <div className="mt-3 flex items-center gap-3">
          <span className="text-[15px] font-bold text-ink">{line.favouriteShort}</span>
          <span className="rounded-lg bg-[#E8F1FF] px-3 py-1.5 text-[17px] font-extrabold text-link tabular">{line.back}</span>
          <span className="rounded-lg bg-[#FDECEF] px-3 py-1.5 text-[17px] font-extrabold text-leather tabular">{line.lay}</span>
          <span className="ml-auto text-[12px] text-steel-500 tabular">
            {state.setup.teamA.shortName} {line.decimal[state.setup.teamA.id].toFixed(2)} · {state.setup.teamB.shortName} {line.decimal[state.setup.teamB.id].toFixed(2)}
          </span>
        </div>
      )}
      {sessions.length > 0 && (
        <>
          <p className="mt-4 text-[13px] font-semibold text-ink">{batting.shortName} session runs</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {sessions.map((s) => (
              <div key={s.over} className={`flex items-center justify-between rounded-xl border px-3 py-2 ${s.actual !== null ? "border-black/[0.06] bg-canvas" : "border-black/10 bg-white"}`}>
                <span className="text-[13px] text-steel-500">{s.over} ov</span>
                <span className="text-[15px] font-bold text-ink tabular">{s.actual !== null ? s.actual : `${s.low}–${s.high}`}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
