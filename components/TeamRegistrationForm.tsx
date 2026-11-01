"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Send, AlertTriangle } from "lucide-react";
import ImagePick from "@/components/ImagePick";
import RosterEditor, { type PlayerDraft } from "@/components/RosterEditor";
import { saveTeamRegistration } from "@/app/team-actions";

const COLORS = ["#12A150", "#1A6FE0", "#C81E3A", "#F5B700", "#7C3AED", "#E0479E", "#0E9AA7", "#111827"];

export interface TeamFormInitial {
  name: string;
  shortName: string;
  color: string;
  logo: string | null;
  status: "INVITED" | "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  players: PlayerDraft[];
}

export default function TeamRegistrationForm({ teamId, tournamentTitle, initial }: { teamId: string; tournamentTitle: string; initial: TeamFormInitial }) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [shortName, setShortName] = useState(initial.shortName);
  const [color, setColor] = useState(initial.color);
  const [logo, setLogo] = useState<string | null>(initial.logo);
  const [players, setPlayers] = useState<PlayerDraft[]>(initial.players);
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const [pending, start] = useTransition();

  const save = (submit: boolean) =>
    start(async () => {
      const payload = JSON.stringify({ name, shortName, color, logo, players: players.map(({ key: _k, ...p }) => p) });
      const res = await saveTeamRegistration(teamId, payload, submit);
      setMsg(res ?? null);
      if (res?.ok) router.refresh();
    });

  const banner =
    initial.status === "SUBMITTED"
      ? { icon: <Clock size={18} />, cls: "bg-[#E8F1FF] text-link", text: "Waiting for the tournament admin to approve your team." }
      : initial.status === "APPROVED"
        ? { icon: <CheckCircle2 size={18} />, cls: "bg-pitch/10 text-pitch-deep", text: "Approved. Changes you submit now go back to the admin for approval." }
        : initial.status === "REJECTED"
          ? { icon: <AlertTriangle size={18} />, cls: "bg-leather/10 text-leather", text: `Changes requested: ${initial.reviewNote ?? ""}` }
          : null;

  return (
    <div className="space-y-4 p-4 pb-10">
      {banner && (
        <div className={`flex gap-2.5 rounded-xl px-4 py-3 text-[14px] font-medium ${banner.cls}`}>
          <span className="mt-0.5 shrink-0">{banner.icon}</span>
          <span>{banner.text}</span>
        </div>
      )}

      <section className="metal-card space-y-3 p-4">
        <p className="text-[15px] font-bold text-ink">Team details</p>
        <div className="flex items-center gap-3">
          <ImagePick value={logo} onChange={setLogo} label="Team logo" size={72} />
          <div className="grid flex-1 grid-cols-[1fr_72px] gap-2">
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" aria-label="Team name" />
            <input className="field text-center uppercase" maxLength={4} value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="ABC" aria-label="Short name" />
          </div>
        </div>
        <div className="flex gap-2" role="radiogroup" aria-label="Team colour">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={color === c} onClick={() => setColor(c)} className={`h-8 w-8 rounded-full ring-offset-2 ${color === c ? "ring-2 ring-navy" : ""}`} style={{ background: c }} />
          ))}
        </div>
        <p className="text-[12px] text-steel-500">Playing in {tournamentTitle}</p>
      </section>

      <section className="metal-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[15px] font-bold text-ink">Players</p>
          <span className="text-[12px] text-steel-500">{players.length} added</span>
        </div>
        <RosterEditor players={players} onChange={setPlayers} />
      </section>

      {msg?.error && <p className="rounded-xl bg-leather/10 px-4 py-3 text-[14px] text-leather">{msg.error}</p>}
      {msg?.ok && <p className="rounded-xl bg-pitch/10 px-4 py-3 text-[14px] text-pitch-deep">{msg.ok}</p>}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={pending} onClick={() => save(false)} className="btn-ghost">
          Save draft
        </button>
        <button type="button" disabled={pending} onClick={() => save(true)} className="btn-primary">
          <Send size={17} /> {pending ? "Sending…" : "Submit for approval"}
        </button>
      </div>
    </div>
  );
}
