import { sessionLines } from "@/lib/odds";
import type { MatchState } from "@/lib/scoring-engine";
import type { TeamRecord } from "@/hooks/useTeamRecords";

/** Projected score at over checkpoints, in plain cricket terms (win chance is shown by WinMeter). */
export default function OddsPanel({ state }: { state: MatchState; records?: Record<string, TeamRecord> }) {
  if (state.result) return null;
  const inn = state.innings[state.currentInningsIndex];
  const { teamA, teamB, rules } = state.setup;
  if (sessionLines(state).length === 0 || inn.isSuperOver) return null;
  const batting = teamA.id === inn.battingTeamId ? teamA : teamB;
  const points = sessionLines(state);
  return (
    <div className="bg-white px-4 py-4">
      <div className="flex items-center justify-between">
        <span className="text-[16px] font-semibold text-ink">Projected score</span>
        <span className="text-[11px] text-steel-500">From the match so far</span>
      </div>
      {(
        <>
          <p className="mt-3 text-[13px] font-semibold text-ink">{batting.name} batting · if the current pace holds</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {points.map((s) => (
              <div key={s.over} className={`flex items-center justify-between rounded-xl border px-3 py-2 ${s.actual !== null ? "border-black/[0.06] bg-canvas" : "border-black/10 bg-white"}`}>
                <span className="text-[13px] text-steel-500">{s.over === rules.oversPerInnings ? `End (${s.over} ov)` : `After ${s.over} ov`}</span>
                <span className="text-[15px] font-bold text-ink tabular">{s.actual !== null ? s.actual : `${s.low}–${s.high}`}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
