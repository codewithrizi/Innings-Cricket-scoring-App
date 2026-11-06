"use client";

import { useState, useTransition } from "react";
import { adminSetFeature } from "@/app/admin-actions";
import { FEATURES, type FeatureFlags, type FeatureKey } from "@/lib/features";

/** Owner: turn each update on or off for everyone, instantly. */
export default function FeatureSwitches({ flags, canEdit }: { flags: FeatureFlags; canEdit: boolean }) {
  const [on, setOn] = useState(flags);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const flip = (key: FeatureKey, v: boolean) => {
    setOn((c) => ({ ...c, [key]: v }));
    start(async () => {
      const r = await adminSetFeature(key, v);
      setMsg(r);
      if (r.error) setOn((c) => ({ ...c, [key]: !v }));
    });
  };
  return (
    <section className="metal-card m-4">
      <div className="px-4 pt-3">
        <h2 className="text-[16px] font-bold text-ink">Features</h2>
        <p className="text-[13px] text-steel-500">{canEdit ? "Switch any update on or off for everyone. It changes in the app within a minute, no new release needed." : "Only the owner can change these."}</p>
      </div>
      <ul className="divide-y divide-black/[0.06]">
        {FEATURES.map((f) => (
          <li key={f.key}>
            <label className="flex items-center gap-3 px-4 py-3.5">
              <span className="flex-1">
                <span className="flex items-center gap-2 text-[15px] font-bold text-ink">
                  {f.title}
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${on[f.key] ? "bg-pitch/15 text-pitch-deep" : "bg-black/[0.06] text-steel-500"}`}>{on[f.key] ? "On" : "Off"}</span>
                </span>
                <span className="mt-0.5 block text-[12px] leading-snug text-steel-500">{f.desc}</span>
              </span>
              <input type="checkbox" className="h-6 w-6 shrink-0 accent-[#16A34A]" checked={on[f.key]} disabled={!canEdit || pending} onChange={(e) => flip(f.key, e.target.checked)} />
            </label>
          </li>
        ))}
      </ul>
      {msg && <p className={`px-4 pb-3 text-[13px] font-semibold ${msg.error ? "text-leather" : "text-pitch-deep"}`}>{msg.error ?? msg.ok}</p>}
    </section>
  );
}
