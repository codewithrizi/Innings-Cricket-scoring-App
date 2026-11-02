"use client";

import { useActionState } from "react";
import { Hash } from "lucide-react";
import { enrollTeamByCode, type ActionResult } from "@/app/player-actions";

/** Tournament admin enters a captain's Team ID to add the whole team with its players. */
export default function EnrollByCode({ tournamentId }: { tournamentId: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(enrollTeamByCode.bind(null, tournamentId), undefined);
  return (
    <form action={action} className="metal-card mt-3 space-y-2 p-4">
      <p className="text-[15px] font-bold text-ink">Add a team by Team ID</p>
      <p className="text-[12px] text-steel-500">Captains find it on their team page. The team joins approved, with all its players.</p>
      <div className="flex gap-2">
        <input name="code" required placeholder="Team ID (T-…)" className="field !py-3 uppercase" aria-label="Team ID" />
        <button disabled={pending} className="flex shrink-0 items-center gap-1 rounded-xl bg-navy px-4 text-[14px] font-bold text-white">
          <Hash size={15} /> {pending ? "…" : "Add"}
        </button>
      </div>
      {state?.error && <p className="text-[13px] text-leather">{state.error}</p>}
      {state?.ok && <p className="text-[13px] text-pitch-deep">{state.ok}</p>}
    </form>
  );
}
