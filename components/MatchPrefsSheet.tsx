"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PREFS, RATES_ENABLED, readPrefs, writePrefs, type MatchPrefs } from "@/lib/odds";

/** Keeps match view preferences in sync across components on the page. */
export function useMatchPrefs(): MatchPrefs {
  const [p, setP] = useState<MatchPrefs>(DEFAULT_PREFS);
  useEffect(() => {
    const load = () => setP(readPrefs());
    load();
    window.addEventListener("innings:prefs", load);
    return () => window.removeEventListener("innings:prefs", load);
  }, []);
  return p;
}

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-xl border border-black/10 bg-white px-4 py-3">
      <span>
        <span className="block text-[15px] font-semibold text-ink">{label}</span>
        <span className="block text-[12px] text-steel-500">{hint}</span>
      </span>
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-[rgb(var(--c-pitch))]" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Match preferences: how win chance is shown, and which score projections appear. */
export default function MatchPrefsPanel() {
  const p = useMatchPrefs();
  const set = (patch: Partial<MatchPrefs>) => writePrefs({ ...p, ...patch });
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-[13px] font-bold text-steel-500">Win chance view</p>
        <div className="space-y-2">
          <label className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${p.winView === "graph" ? "border-pitch bg-pitch/[0.05]" : "border-black/10 bg-white"}`}>
            <input type="radio" name="winView" className="h-5 w-5 accent-[rgb(var(--c-pitch))]" checked={p.winView === "graph"} onChange={() => set({ winView: "graph" })} />
            <span className="flex-1">
              <span className="block text-[15px] font-semibold text-ink">Graph view</span>
              <span className="mt-1.5 flex items-center gap-2 text-[12px] font-bold tabular">
                <span className="text-link">70%</span>
                <span className="flex h-1.5 flex-1 overflow-hidden rounded-full">
                  <span className="w-[70%] bg-link" />
                  <span className="flex-1 bg-leather" />
                </span>
                <span className="text-leather">30%</span>
              </span>
            </span>
          </label>
          {RATES_ENABLED && (
            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${p.winView === "number" ? "border-pitch bg-pitch/[0.05]" : "border-black/10 bg-white"}`}>
              <input type="radio" name="winView" className="h-5 w-5 accent-[rgb(var(--c-pitch))]" checked={p.winView === "number"} onChange={() => set({ winView: "number" })} />
              <span className="flex-1">
                <span className="block text-[15px] font-semibold text-ink">Number view</span>
                <span className="mt-1.5 flex gap-1.5 text-[13px] font-bold tabular">
                  <span className="rounded bg-[#E8F1FF] px-2 py-0.5 text-link">45</span>
                  <span className="rounded bg-[#FDECEF] px-2 py-0.5 text-leather">47</span>
                </span>
              </span>
            </label>
          )}
        </div>
      </div>
      <div>
        <p className="mb-2 text-[13px] font-bold text-steel-500">Score projection</p>
        <div className="space-y-2">
          <Switch on={p.overWise} onChange={(v) => set({ overWise: v })} label="Over-wise runs" hint="This over and the next two" />
          <Switch on={p.mid} onChange={(v) => set({ mid: v })} label="Mid innings projection" hint="Runs at 6 and 10 overs" />
          <Switch on={p.full} onChange={(v) => set({ full: v })} label="Full innings projection" hint="Runs at the end of the innings" />
        </div>
      </div>
      <p className="text-[11px] text-steel-500">Worked out from the match so far. For information only.</p>
    </div>
  );
}
