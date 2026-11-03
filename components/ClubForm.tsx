"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import ImagePick from "@/components/ImagePick";
import { saveClub } from "@/app/team-actions";

const BALLS: [string, string][] = [
  ["LEATHER", "Leather ball"],
  ["TENNIS", "Tennis ball"],
  ["TAPE", "Tape ball"],
  ["PUFF", "Puff ball"],
];
const COLORS = ["#12A150", "#1A6FE0", "#C81E3A", "#F5B700", "#7C3AED", "#E0479E", "#0E9AA7", "#111827"];

export interface ClubInitial {
  name: string;
  city: string;
  year: string;
  balls: string[];
  about: string;
  color: string;
  logo: string | null;
}

export default function ClubForm({ clubId, initial, next }: { clubId: string | null; initial: ClubInitial; next?: "tournament" | null }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = await saveClub(clubId, JSON.stringify(f));
      if (res?.error) return setMsg(res.error);
      if (res?.id) router.push(next === "tournament" ? `/leagues/new?club=${res.id}` : `/clubs/${res.id}`);
    });
  return (
    <div className="space-y-4 p-4 pb-10">
      {!clubId && (
        <div className="px-1">
          <p className="text-[15px] font-bold text-ink">Run your cricket under one club</p>
          <p className="mt-1 text-[13px] leading-relaxed text-steel-500">A club keeps your tournaments, teams and members in one place, with stats for every season.</p>
        </div>
      )}
      <section className="metal-card space-y-3 p-4">
        <div className="flex items-center gap-3">
          <ImagePick value={f.logo} onChange={(logo) => setF({ ...f, logo })} label="Club logo" size={72} />
          <div className="flex-1 space-y-2">
            <input className="field" placeholder="Club name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Club name" />
            <input className="field" placeholder="City" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} aria-label="City" />
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-[13px] font-semibold text-ink">Founded in</span>
          <input className="field" inputMode="numeric" maxLength={4} placeholder="e.g. 2015" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value.replace(/\D/g, "") })} aria-label="Year founded" />
        </label>
        <div>
          <span className="mb-1.5 block text-[13px] font-semibold text-ink">Ball types played</span>
          <div className="flex flex-wrap gap-2">
            {BALLS.map(([k, l]) => {
              const on = f.balls.includes(k);
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => setF({ ...f, balls: on ? f.balls.filter((b) => b !== k) : [...f.balls, k] })} className={`rounded-full border px-4 py-2 text-[14px] font-semibold ${on ? "border-navy bg-navy text-white" : "border-black/15 bg-white text-ink"}`}>
                  {l}
                </button>
              );
            })}
          </div>
        </div>
        <textarea className="field" rows={2} placeholder="About the club (optional)" value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} aria-label="About" />
        <div className="flex gap-2" role="radiogroup" aria-label="Club colour">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={f.color === c} onClick={() => setF({ ...f, color: c })} className={`h-8 w-8 rounded-full ring-offset-2 ${f.color === c ? "ring-2 ring-navy" : ""}`} style={{ background: c }} />
          ))}
        </div>
      </section>
      {!clubId && <p className="px-1 text-[13px] text-steel-500">You join the club as its owner. Add members and give them roles from the club page after it is created.</p>}
      {msg && <p className="rounded-xl bg-leather/10 px-4 py-3 text-[14px] text-leather">{msg}</p>}
      <button type="button" disabled={pending} onClick={save} className="btn-primary w-full">
        <Save size={17} /> {pending ? "Saving…" : clubId ? "Save club" : "Create club"}
      </button>
    </div>
  );
}
