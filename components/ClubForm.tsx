"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import ImagePick from "@/components/ImagePick";
import RosterEditor, { type PlayerDraft } from "@/components/RosterEditor";
import { saveClub } from "@/app/team-actions";

const COLORS = ["#12A150", "#1A6FE0", "#C81E3A", "#F5B700", "#7C3AED", "#E0479E", "#0E9AA7", "#111827"];

export interface ClubInitial {
  name: string;
  city: string;
  about: string;
  color: string;
  logo: string | null;
  players: PlayerDraft[];
}

export default function ClubForm({ clubId, initial, next }: { clubId: string | null; initial: ClubInitial; next?: "tournament" | null }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = await saveClub(clubId, JSON.stringify({ ...f, players: f.players.map(({ key: _k, ...p }) => p) }));
      if (res?.error) return setMsg(res.error);
      if (res?.id) router.push(next === "tournament" ? `/leagues/new?club=${res.id}` : `/clubs/${res.id}`);
    });
  return (
    <div className="space-y-4 p-4 pb-10">
      <section className="metal-card space-y-3 p-4">
        <div className="flex items-center gap-3">
          <ImagePick value={f.logo} onChange={(logo) => setF({ ...f, logo })} label="Club logo" size={72} />
          <div className="flex-1 space-y-2">
            <input className="field" placeholder="Club name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Club name" />
            <input className="field" placeholder="City" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} aria-label="City" />
          </div>
        </div>
        <textarea className="field" rows={2} placeholder="About the club (optional)" value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} aria-label="About" />
        <div className="flex gap-2" role="radiogroup" aria-label="Club colour">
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
        <RosterEditor players={f.players} onChange={(players) => setF({ ...f, players })} />
      </section>
      {msg && <p className="rounded-xl bg-leather/10 px-4 py-3 text-[14px] text-leather">{msg}</p>}
      <button type="button" disabled={pending} onClick={save} className="btn-primary w-full">
        <Save size={17} /> {pending ? "Saving…" : clubId ? "Save club" : "Create club"}
      </button>
    </div>
  );
}
