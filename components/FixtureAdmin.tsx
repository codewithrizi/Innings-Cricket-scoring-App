"use client";

import { useActionState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { resetFixture, updateFixture, type AdminResult } from "@/app/match-admin-actions";
import { MATCH_TYPES, type MatchType } from "@/lib/stages";

export interface FixtureAdminProps {
  matchId: string;
  started: boolean;
  scheduledAt: string;
  venue: string;
  overs: number;
  homeTeamId: string;
  awayTeamId: string;
  teams: { id: string; name: string }[];
  matchType: MatchType;
  groupId: string;
  pools: { id: string; name: string }[];
}

export default function FixtureAdmin(p: FixtureAdminProps) {
  const [saved, save, saving] = useActionState<AdminResult, FormData>(updateFixture.bind(null, p.matchId), undefined);
  const [reset, doReset, resetting] = useActionState<AdminResult, FormData>(resetFixture.bind(null, p.matchId), undefined);
  return (
    <div className="space-y-4 p-4 pb-10">
      <form action={save} className="metal-card space-y-3 p-4">
        <span className="label">Match details</span>
        <label className="block text-[13px] font-semibold text-steel-500">
          Match type
          <select name="matchType" defaultValue={p.matchType} className="field mt-1 appearance-none">
            {MATCH_TYPES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        {p.pools.length > 0 && p.matchType === "GROUP" && (
          <label className="block text-[13px] font-semibold text-steel-500">
            Pool
            <select name="groupId" defaultValue={p.groupId} className="field mt-1 appearance-none">
              {p.pools.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block text-[13px] font-semibold text-steel-500">
          Date and time (Pakistan time)
          <input type="datetime-local" name="scheduledAt" defaultValue={p.scheduledAt} className="field mt-1" />
        </label>
        <label className="block text-[13px] font-semibold text-steel-500">
          Ground
          <input name="venue" defaultValue={p.venue} maxLength={80} placeholder="Ground name" className="field mt-1" />
        </label>
        <label className="block text-[13px] font-semibold text-steel-500">
          Overs per innings
          <input type="number" name="oversPerInnings" min={1} max={50} defaultValue={p.overs} disabled={p.started} className="field mt-1 disabled:opacity-50" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {(["homeTeamId", "awayTeamId"] as const).map((k, i) => (
            <label key={k} className="block text-[13px] font-semibold text-steel-500">
              {i === 0 ? "Home team" : "Away team"}
              <select name={k} defaultValue={p[k]} disabled={p.started} className="field mt-1 appearance-none disabled:opacity-50">
                <option value="">To be decided</option>
                {p.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {p.started && <p className="text-[12px] text-steel-500">Scoring has started, so teams and overs are locked. Reset the match to change them.</p>}
        {saved?.error && <p className="rounded-xl bg-leather/10 px-3 py-2 text-[13px] text-leather">{saved.error}</p>}
        {saved?.ok && <p className="rounded-xl bg-pitch/10 px-3 py-2 text-[13px] text-pitch-deep">{saved.ok}</p>}
        <button disabled={saving} className="btn-primary w-full">
          <Save size={17} /> {saving ? "Saving…" : "Save match"}
        </button>
      </form>

      <form action={doReset} className="metal-card space-y-3 border border-leather/30 p-4">
        <span className="label text-leather">Reset match</span>
        <p className="text-[14px] text-ink-2">
          Clears the whole score so the match can be played again. The result leaves the points table, team ratings and player stats, and a knockout winner is taken back out of the next round. The phone that was scoring is locked.
        </p>
        <input name="confirm" placeholder="Type RESET" autoCapitalize="characters" className="field" aria-label="Type RESET to confirm" />
        {reset?.error && <p className="rounded-xl bg-leather/10 px-3 py-2 text-[13px] text-leather">{reset.error}</p>}
        {reset?.ok && <p className="rounded-xl bg-pitch/10 px-3 py-2 text-[13px] text-pitch-deep">{reset.ok}</p>}
        <button disabled={resetting} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-leather px-5 py-3.5 text-[15px] font-bold text-white disabled:opacity-50">
          <RotateCcw size={17} /> {resetting ? "Resetting…" : "Reset match"}
        </button>
      </form>
    </div>
  );
}
