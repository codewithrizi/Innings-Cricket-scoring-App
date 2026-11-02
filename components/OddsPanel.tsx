"use client";

import { overLines, sessionLines } from "@/lib/odds";
import type { MatchState } from "@/lib/scoring-engine";
import type { TeamRecord } from "@/hooks/useTeamRecords";
import { useMatchPrefs } from "@/components/MatchPrefsSheet";

/** Score projection: over-wise runs and runs at overs, filtered by the viewer's match preferences. */
export default function OddsPanel({ state }: { state: MatchState; records?: Record<string, TeamRecord> }) {
  const prefs = useMatchPrefs();
  if (state.result) return null;
  const inn = state.innings[state.currentInningsIndex];
  if (inn.isSuperOver) return null;
  const { teamA, teamB, rules } = state.setup;
  const batting = teamA.id === inn.battingTeamId ? teamA : teamB;
  const overs = prefs.overWise ? overLines(state) : [];
  const totals = sessionLines(state).filter((s) => (s.over === rules.oversPerInnings ? prefs.full : prefs.mid));
  if (overs.length === 0 && totals.length === 0) return null;
  return (
    <div className="bg-white px-4 py-4">
      <div className="flex items-center justify-between">
        <span className="text-[16px] font-semibold text-ink">Score projection</span>
        <span className="text-[11px] text-steel-500">{batting.shortName} batting · from the match so far</span>
      </div>

      {overs.length > 0 && (
        <>
          <p className="mt-3 text-[13px] font-semibold text-ink">Over-wise runs</p>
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
          <p className="mt-4 text-[13px] font-semibold text-ink">Runs at overs</p>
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
