"use client";

import { useState, useTransition } from "react";
import { Lock, LockOpen } from "lucide-react";
import { adminSetStreamLock } from "@/app/admin-actions";

/** Super admin: live stream access codes on/off for everyone. */
export default function StreamLockSwitch({ locked }: { locked: boolean }) {
  const [on, setOn] = useState(locked);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className={`m-4 mb-0 rounded-2xl border-2 p-4 ${on ? "border-amberx bg-amberx/10" : "border-pitch bg-pitch/10"}`}>
      <label className="flex items-center gap-3">
        {on ? <Lock size={22} className="shrink-0 text-amberx-soft" /> : <LockOpen size={22} className="shrink-0 text-pitch-deep" />}
        <span className="flex-1">
          <span className="block text-[16px] font-bold text-ink">Live stream access codes</span>
          <span className="block text-[13px] text-steel-700">{on ? "On: Go Live and the scoreboard need an access code (or a video when ads are on)." : "Off: Go Live and the scoreboard are free for everyone."}</span>
        </span>
        <input
          type="checkbox"
          className="h-6 w-6 accent-[#16A34A]"
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const v = e.target.checked;
            setOn(v);
            start(async () => {
              const r = await adminSetStreamLock(v);
              setMsg(r);
              if (r.error) setOn(!v);
            });
          }}
        />
      </label>
      {msg && <p className={`mt-2 text-[13px] font-semibold ${msg.error ? "text-leather" : "text-pitch-deep"}`}>{msg.error ?? msg.ok}</p>}
    </section>
  );
}
