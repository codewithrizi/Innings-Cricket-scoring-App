"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { createFixture, type AdminResult } from "@/app/match-admin-actions";
import { MATCH_TYPES, type MatchType } from "@/lib/stages";

/** Admin adds any match by hand and picks what kind it is. */
export default function AddMatchForm({ tournamentId, teams, pools }: { tournamentId: string; teams: { id: string; name: string; groupId: string | null }[]; pools: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<AdminResult, FormData>(createFixture.bind(null, tournamentId), undefined);
  const [type, setType] = useState<MatchType>("GROUP");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const playoff = type !== "GROUP" && type !== "FRIENDLY";
  return (
    <form ref={ref} action={action} className="metal-card space-y-3 p-4">
      <span className="label">Add a match</span>
      <label className="block text-[13px] font-semibold text-steel-500">
        Match type
        <select name="matchType" value={type} onChange={(e) => setType(e.target.value as MatchType)} className="field mt-1 appearance-none">
          {MATCH_TYPES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        {(["homeTeamId", "awayTeamId"] as const).map((k, i) => (
          <label key={k} className="block text-[13px] font-semibold text-steel-500">
            {i === 0 ? "Team 1" : "Team 2"}
            <select name={k} defaultValue="" className="field mt-1 appearance-none">
              <option value="">{playoff ? "Decided later" : "Pick a team"}</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {type === "GROUP" && pools.length > 0 && (
        <label className="block text-[13px] font-semibold text-steel-500">
          Pool
          <select name="groupId" defaultValue="" className="field mt-1 appearance-none">
            <option value="">Pool of team 1</option>
            {pools.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <input type="datetime-local" name="scheduledAt" className="field" aria-label="Date and time (Pakistan time)" />
        <input name="venue" maxLength={80} placeholder="Ground (optional)" className="field" aria-label="Ground" />
      </div>
      {playoff && <p className="text-[12px] text-steel-500">Playoff teams can be left as “Decided later”: winners fill in automatically when the earlier matches finish (Qualifier 1 and Eliminator lead to Qualifier 2, then the Final).</p>}
      {state?.error && <p className="text-[13px] text-leather">{state.error}</p>}
      {state?.ok && <p className="text-[13px] text-pitch-deep">{state.ok}</p>}
      <button disabled={pending} className="btn-ghost w-full">
        <CalendarPlus size={17} /> {pending ? "Adding…" : "Add match"}
      </button>
    </form>
  );
}
