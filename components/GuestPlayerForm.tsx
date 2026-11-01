"use client";

import { useActionState, useEffect, useRef } from "react";
import { UserPlus } from "lucide-react";
import { addGuestPlayer, type ActionState } from "@/app/actions";

export default function GuestPlayerForm({ teamId }: { teamId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addGuestPlayer.bind(null, teamId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="metal-card mt-4 space-y-3 p-4">
      <span className="label">Add offline / guest player</span>
      <input name="name" required placeholder="Player name" className="field" />
      <div className="grid grid-cols-2 gap-2">
        <input name="phone" type="tel" placeholder="Phone (optional)" className="field" />
        <select name="speciality" defaultValue="ALL_ROUNDER" className="field">
          <option value="BATTER">Batter</option>
          <option value="BOWLER">Bowler</option>
          <option value="ALL_ROUNDER">All-rounder</option>
          <option value="WICKET_KEEPER">Wicket-keeper</option>
        </select>
      </div>
      {state?.error && <p className="text-[13px] text-red-300">{state.error}</p>}
      {state?.ok && <p className="text-[13px] text-pitch">{state.ok}</p>}
      <button disabled={pending} className="btn-ghost w-full">
        <UserPlus size={16} /> {pending ? "Adding…" : "Add player"}
      </button>
    </form>
  );
}
