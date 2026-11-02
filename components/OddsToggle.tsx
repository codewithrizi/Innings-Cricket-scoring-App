"use client";

import { useEffect, useState } from "react";
import { oddsAllowed, readShowOdds, writeShowOdds } from "@/lib/odds";

/** Show match predictions (win chance and projected score) on match pages. */
export default function OddsToggle() {
  const [allowed, setAllowed] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    setAllowed(oddsAllowed());
    setOn(readShowOdds());
  }, []);
  if (!allowed) return null;
  return (
    <section className="metal-card m-4 p-4">
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className="block text-[16px] font-bold text-ink">Projected score</span>
          <span className="mt-0.5 block text-[13px] text-steel-500">Projected score after 6, 10 overs and at the end of the innings, worked out from the match.</span>
        </span>
        <input
          type="checkbox"
          className="h-6 w-6 shrink-0 accent-[rgb(var(--c-pitch))]"
          checked={on}
          onChange={(e) => {
            setOn(e.target.checked);
            writeShowOdds(e.target.checked);
          }}
        />
      </label>
    </section>
  );
}
