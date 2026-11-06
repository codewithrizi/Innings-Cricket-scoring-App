"use client";

import { useMemo, useState } from "react";
import AwardPoster, { type AwardInput } from "@/components/AwardPoster";

export interface AwardsEntry {
  id: "player" | "batter" | "bowler";
  label: string;
  input: AwardInput;
}

export default function AwardsStudio({ entries }: { entries: AwardsEntry[] }) {
  const [sel, setSel] = useState(entries[0]?.id);
  const cur = useMemo(() => entries.find((e) => e.id === sel) ?? entries[0], [entries, sel]);
  if (!cur) return null;
  return (
    <div>
      <div className="mb-4 flex gap-2">
        {entries.map((e) => (
          <button key={e.id} type="button" onClick={() => setSel(e.id)} className={`flex-1 rounded-xl border px-2 py-2.5 text-[13px] font-bold ${sel === e.id ? "border-navy bg-navy text-white" : "border-black/10 bg-white text-ink"}`}>
            {e.label}
          </button>
        ))}
      </div>
      <div className="mb-4 rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-[12px] font-bold uppercase tracking-wide text-steel-500">{cur.input.kicker} {cur.input.headline}</p>
        <p className="mt-1 text-[20px] font-bold text-ink">{cur.input.name}</p>
        <p className="text-[14px] text-steel-500">
          {cur.input.team} · {cur.input.note}
        </p>
      </div>
      <AwardPoster key={cur.id} input={cur.input} />
    </div>
  );
}
