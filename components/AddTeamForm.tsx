"use client";

import { useActionState, useRef, useEffect } from "react";
import { Plus } from "lucide-react";
import { addTeam, type ActionState } from "@/app/actions";

const COLORS = ["#10B981", "#F59E0B", "#3B82F6", "#EF4444", "#A855F7", "#EC4899", "#14B8A6", "#E5E7EB"];

export default function AddTeamForm({ tournamentId }: { tournamentId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addTeam.bind(null, tournamentId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="metal-card mt-3 space-y-3 p-4">
      <span className="label">Add team shell</span>
      <div className="grid grid-cols-[1fr_76px] gap-2">
        <input name="name" required placeholder="e.g. Lahore Tigers" className="field" />
        <input name="shortName" maxLength={4} placeholder="LHT" className="field text-center uppercase" />
      </div>
      <div className="flex gap-2">
        {COLORS.map((c, i) => (
          <label key={c} className="relative">
            <input type="radio" name="color" value={c} defaultChecked={i === 0} className="peer sr-only" />
            <span className="block h-7 w-7 rounded-full border-2 border-transparent peer-checked:border-white" style={{ background: c }} />
          </label>
        ))}
      </div>
      {state?.error && <p className="text-[13px] text-red-300">{state.error}</p>}
      {state?.ok && <p className="text-[13px] text-pitch">{state.ok} — share the captain link above.</p>}
      <button disabled={pending} className="btn-primary w-full !py-3">
        <Plus size={16} /> {pending ? "Adding…" : "Add team"}
      </button>
    </form>
  );
}
