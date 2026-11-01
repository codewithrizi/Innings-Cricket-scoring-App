"use client";

import { useActionState, useState } from "react";
import { createTournament, type ActionState } from "@/app/actions";

const sel = "field appearance-none";

export default function NewTournamentForm({ clubId, clubName }: { clubId?: string | null; clubName?: string | null } = {}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createTournament, undefined);
  const [format, setFormat] = useState("SINGLE_ROUND_ROBIN");
  const [matchFormat, setMatchFormat] = useState("CUSTOM");
  const [box, setBox] = useState(false);

  return (
    <form action={action} className="space-y-4 p-4 pb-8">
      {clubId && <input type="hidden" name="clubId" value={clubId} />}
      {clubName && <p className="rounded-xl bg-[#E8F1FF] px-4 py-3 text-[14px] font-semibold text-link">Hosted by {clubName}</p>}
      <section className="metal-card space-y-3 p-4">
        <span className="label">Basics</span>
        <input name="title" required minLength={3} placeholder="Tournament title" className="field" />
        <div className="grid grid-cols-2 gap-2">
          <input name="city" required placeholder="City" className="field" />
          <input name="venue" placeholder="Ground (optional)" className="field" />
        </div>
        <select name="ballType" defaultValue="TENNIS" className={sel}>
          <option value="TENNIS">Tennis ball</option>
          <option value="TAPE">Tape ball</option>
          <option value="HARD_TENNIS">Hard tennis</option>
          <option value="LEATHER">Leather (hard ball)</option>
          <option value="RUBBER">Rubber ball</option>
          <option value="PUFF">Puff ball (gully rules)</option>
        </select>
      </section>

      <section className="metal-card space-y-3 p-4">
        <span className="label">Format</span>
        <select name="format" value={format} onChange={(e) => setFormat(e.target.value)} className={sel}>
          <option value="SINGLE_ROUND_ROBIN">Single round robin league</option>
          <option value="DOUBLE_ROUND_ROBIN">Double round robin league</option>
          <option value="KNOCKOUT">Knockout bracket</option>
          <option value="GROUP_STAGE_KNOCKOUT">Group stage + knockout playoffs</option>
          <option value="FRIENDLY_SERIES">Friendly series</option>
        </select>
        {format === "GROUP_STAGE_KNOCKOUT" ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[12px] text-steel-500">
              Pools
              <input name="groupCount" type="number" min={2} max={8} defaultValue={2} className="field mt-1" />
            </label>
            <label className="text-[12px] text-steel-500">
              Advancing per pool
              <input name="teamsAdvancingPerGroup" type="number" min={1} max={4} defaultValue={2} className="field mt-1" />
            </label>
          </div>
        ) : (
          <>
            <input type="hidden" name="groupCount" value={1} />
            <input type="hidden" name="teamsAdvancingPerGroup" value={2} />
          </>
        )}
        <div className="grid grid-cols-4 gap-2">
          {["T10", "T20", "ODI", "CUSTOM"].map((m) => (
            <button type="button" key={m} onClick={() => setMatchFormat(m)} className={`rounded-xl border py-2.5 text-[13px] font-semibold ${matchFormat === m ? "border-pitch bg-pitch/15 text-pitch" : "border-black/10"}`}>
              {m === "CUSTOM" ? "Custom" : m}
            </button>
          ))}
        </div>
        <input type="hidden" name="matchFormat" value={matchFormat} />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12px] text-steel-500">
            Overs per innings
            <input name="oversPerInnings" type="number" min={1} max={50} defaultValue={8} disabled={matchFormat !== "CUSTOM"} className="field mt-1 disabled:opacity-40" />
          </label>
          <label className="text-[12px] text-steel-500">
            Max overs / bowler
            <input name="maxOversPerBowler" type="number" min={0} max={50} defaultValue={2} className="field mt-1" />
          </label>
          <label className="text-[12px] text-steel-500">
            Players per side
            <input name="playersPerSide" type="number" min={2} max={15} defaultValue={11} className="field mt-1" />
          </label>
          <label className="text-[12px] text-steel-500">
            Powerplay overs
            <input name="powerplayOvers" type="number" min={0} max={20} defaultValue={2} className="field mt-1" />
          </label>
        </div>
        {matchFormat !== "CUSTOM" && <input type="hidden" name="oversPerInnings" value={matchFormat === "T10" ? 10 : matchFormat === "T20" ? 20 : 50} />}
      </section>

      <section className="metal-card space-y-3 p-4">
        <span className="label">Extras & local rules</span>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12px] text-steel-500">
            Wide runs
            <input name="wideRuns" type="number" min={0} max={5} defaultValue={1} className="field mt-1" />
          </label>
          <label className="text-[12px] text-steel-500">
            No-ball runs
            <input name="noBallRuns" type="number" min={0} max={5} defaultValue={1} className="field mt-1" />
          </label>
          <label className="text-[12px] text-steel-500">
            Minus runs / wicket
            <input name="minusRunsPerWicket" type="number" min={0} max={10} defaultValue={0} className="field mt-1" />
          </label>
          {box && (
            <label className="text-[12px] text-steel-500">
              Direct boundary runs
              <input name="directBoundaryRuns" type="number" min={0} max={6} defaultValue={2} className="field mt-1" />
            </label>
          )}
        </div>
        <label className="flex items-center justify-between py-1 text-[15px]">
          Free hit after no-ball <input type="checkbox" name="freeHit" defaultChecked className="h-5 w-5 accent-emerald-500" />
        </label>
        <label className="flex items-center justify-between py-1 text-[15px]">
          Box cricket direct boundaries <input type="checkbox" name="boxCricket" checked={box} onChange={(e) => setBox(e.target.checked)} className="h-5 w-5 accent-emerald-500" />
        </label>
        <label className="flex items-center justify-between py-1 text-[15px]">
          Net catch is out <input type="checkbox" name="netCatch" className="h-5 w-5 accent-emerald-500" />
        </label>
        <p className="text-[11px] text-steel-500">Points: Win 2 · Tie / No result 1 · Loss 0. Ties on points are separated by Net Run Rate.</p>
      </section>

      {state?.error && <p className="rounded-xl bg-leather/10 px-3 py-2 text-[13px] text-leather">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full">
        {pending ? "Creating…" : "Create tournament"}
      </button>
    </form>
  );
}
