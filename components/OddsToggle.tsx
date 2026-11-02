"use client";

import { useEffect, useState } from "react";
import { oddsAllowed, readShowOdds, writeShowOdds } from "@/lib/odds";

/** Website only: show back/lay odds and session runs on match pages. Hidden in the Android app. */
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
          <span className="block text-[16px] font-bold text-ink">Show odds</span>
          <span className="mt-0.5 block text-[13px] text-steel-500">Back/lay rate and 6 and 10 over session runs on match pages, worked out from the match. For information only.</span>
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
