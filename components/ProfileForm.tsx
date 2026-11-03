"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import ImagePick from "@/components/ImagePick";
import { BATTING_LABEL, BOWLING_LABEL, SPECIALITY_LABEL, type BattingStyle, type BowlingStyle, type Speciality } from "@/components/RosterEditor";
import { saveProfile } from "@/app/player-actions";
import UsernameField from "@/components/UsernameField";

export interface ProfileInitial {
  username: string;
  name: string;
  city: string;
  photo: string | null;
  playingRole: Speciality;
  battingStyle: BattingStyle;
  bowlingStyle: BowlingStyle;
}

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: Record<T, string>; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] font-semibold text-steel-500">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(options) as T[]).map((k) => (
          <button key={k} type="button" onClick={() => onChange(k)} aria-pressed={value === k} className={`rounded-full border px-3.5 py-2 text-[14px] font-semibold ${value === k ? "border-navy bg-navy text-white" : "border-black/15 bg-white text-ink"}`}>
            {options[k]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function ProfileForm({ initial, welcome, next }: { initial: ProfileInitial; welcome?: boolean; next?: string | null }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const [pending, start] = useTransition();
  const cut = useRef<Promise<string | null> | null>(null);
  const [preparing, setPreparing] = useState(false);
  return (
    <div className="space-y-4 p-4 pb-10">
      {welcome && <p className="rounded-xl bg-[#E8F1FF] px-4 py-3 text-[14px] text-link">Welcome! Tell us how you play — captains use this when they add you to a team.</p>}
      <section className="metal-card space-y-2 p-4">
        <p className="text-[13px] font-semibold text-steel-500">Username (your Player ID)</p>
        <UsernameField value={f.username} onChange={(username) => setF((cur) => ({ ...cur, username }))} nameHint={initial.username ? undefined : f.name} />
        {!initial.username && <p className="text-[12px] text-steel-500">We picked a free one from your name. Keep it, tap another, or type your own.</p>}
      </section>
      <section className="metal-card space-y-3 p-4">
        <div className="flex items-center gap-3">
          <ImagePick value={f.photo} onChange={(photo) => setF({ ...f, photo })} onCut={(p) => (cut.current = p)} label="Your photo" size={76} />
          <div className="flex-1 space-y-2">
            <input className="field" placeholder="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Name" />
            <input className="field" placeholder="City" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} aria-label="City" />
          </div>
        </div>
      </section>
      <section className="metal-card space-y-4 p-4">
        <Choice label="I play as" options={SPECIALITY_LABEL} value={f.playingRole} onChange={(playingRole) => setF({ ...f, playingRole })} />
        <Choice label="Batting" options={BATTING_LABEL} value={f.battingStyle} onChange={(battingStyle) => setF({ ...f, battingStyle })} />
        <Choice label="Bowling" options={BOWLING_LABEL} value={f.bowlingStyle} onChange={(bowlingStyle) => setF({ ...f, bowlingStyle })} />
      </section>
      {msg?.error && <p className="rounded-xl bg-leather/10 px-4 py-3 text-[14px] text-leather">{msg.error}</p>}
      <button
        type="button"
        disabled={pending}
        className="btn-primary w-full"
        onClick={() =>
          start(async () => {
            // The no-background copy is usually ready by now; wait a little if not
            let photoCut: string | null = null;
            if (cut.current) {
              setPreparing(true);
              photoCut = await Promise.race([cut.current, new Promise<null>((r) => setTimeout(() => r(null), 12000))]);
              setPreparing(false);
            }
            const res = await saveProfile(JSON.stringify({ ...f, photoCut }));
            if (res?.ok) cut.current = null;
            setMsg(res ?? null);
            if (res?.ok) router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/account");
          })
        }
      >
        <Save size={17} /> {preparing ? "Preparing photo…" : pending ? "Saving…" : "Save profile"}
      </button>
    </div>
  );
}
