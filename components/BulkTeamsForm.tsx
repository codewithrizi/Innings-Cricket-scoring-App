"use client";

import { useActionState, useEffect, useRef } from "react";
import { ListPlus } from "lucide-react";
import { addTeamsBulk, type ActionState } from "@/app/actions";

/** Paste or type many team names at once (one per line). */
export default function BulkTeamsForm({ tournamentId }: { tournamentId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addTeamsBulk.bind(null, tournamentId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="metal-card mt-3 space-y-3 p-4">
      <span className="label">Add many teams</span>
      <textarea name="names" rows={4} placeholder={"Lahore Lions\nKarachi Kings\nGulberg Blasters"} className="field resize-y" aria-label="Team names, one per line" />
      {state?.error && <p className="text-[13px] text-leather">{state.error}</p>}
      {state?.ok && <p className="text-[13px] text-pitch-deep">{state.ok}</p>}
      <button disabled={pending} className="btn-ghost w-full">
        <ListPlus size={17} /> {pending ? "Adding…" : "Add teams"}
      </button>
    </form>
  );
}
