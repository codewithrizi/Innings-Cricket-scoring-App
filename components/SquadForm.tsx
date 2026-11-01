"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import ImagePick from "@/components/ImagePick";
import RosterEditor, { type PlayerDraft } from "@/components/RosterEditor";
import { saveSquad } from "@/app/player-actions";

const COLORS = ["#12A150", "#1A6FE0", "#C81E3A", "#F5B700", "#7C3AED", "#E0479E", "#0E9AA7", "#111827"];

export interface SquadInitial {
  name: string;
  shortName: string;
  city: string;
  color: string;
  logo: string | null;
  clubId: string | null;
  players: PlayerDraft[];
}

export default function SquadForm({ teamId, initial, invites }: { teamId: string | null; initial: SquadInitial; invites?: Record<string, string> }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-4 p-4 pb-10">
      <section className="metal-card space-y-3 p-4">
        <div className="flex items-center gap-3">
          <ImagePick value={f.logo} onChange={(logo) => setF({ ...f, logo })} label="Team logo" size={72} />
          <div className="grid flex-1 grid-cols-[1fr_72px] gap-2">
            <input className="field" placeholder="Team name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Team name" />
            <input className="field text-center uppercase" maxLength={4} placeholder="ABC" value={f.shortName} onChange={(e) => setF({ ...f, shortName: e.target.value })} aria-label="Short name" />
            <input className="field col-span-2" placeholder="City (optional)" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} aria-label="City" />
          </div>
        </div>
        <div className="flex gap-2" role="radiogroup" aria-label="Team colour">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={f.color === c} onClick={() => setF({ ...f, color: c })} className={`h-8 w-8 rounded-full ring-offset-2 ${f.color === c ? "ring-2 ring-navy" : ""}`} style={{ background: c }} />
          ))}
        </div>
      </section>
      <section className="metal-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[15px] font-bold text-ink">Players</p>
          <span className="text-[12px] text-steel-500">{f.players.length} added</span>
        </div>
        <RosterEditor players={f.players} onChange={(players) => setF({ ...f, players })} allowPlayerId invites={invites} teamName={f.name} />
        {!teamId && <p className="mt-3 text-[12px] text-steel-500">After saving, each player added by name gets an invite link so they can join with their own account.</p>}
      </section>
      {msg && <p className="rounded-xl bg-leather/10 px-4 py-3 text-[14px] text-leather">{msg}</p>}
      <button
        type="button"
        disabled={pending}
        className="btn-primary w-full"
        onClick={() =>
          start(async () => {
            const res = await saveSquad(teamId, JSON.stringify({ ...f, players: f.players.map(({ key: _k, code: _c, ...p }) => p) }));
            if (res?.error) return setMsg(res.error);
            if (res?.id) router.push(`/squads/${res.id}`);
          })
        }
      >
        <Save size={17} /> {pending ? "Saving…" : teamId ? "Save team" : "Create team"}
      </button>
    </div>
  );
}
