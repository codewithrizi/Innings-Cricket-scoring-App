"use client";

import { useState, useTransition } from "react";
import { Megaphone } from "lucide-react";
import { adminBroadcast } from "@/app/admin-actions";

export default function AdminBroadcast({ phones }: { phones: number }) {
  const [t, setT] = useState("");
  const [b, setB] = useState("");
  const [u, setU] = useState("/");
  const [sure, setSure] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="metal-card m-4 mb-0 space-y-2 p-4">
      <h2 className="flex items-center gap-2 text-[16px] font-bold text-ink">
        <Megaphone size={18} className="text-pitch-deep" /> Notify everyone
      </h2>
      <p className="text-[13px] text-steel-500">{phones} phones have notifications on.</p>
      <input className="field !py-2.5" value={t} onChange={(e) => setT(e.target.value)} placeholder="Title, e.g. 🏏 New update is here!" maxLength={80} />
      <input className="field !py-2.5" value={b} onChange={(e) => setB(e.target.value)} placeholder="Message" maxLength={240} />
      <input className="field !py-2.5" value={u} onChange={(e) => setU(e.target.value)} placeholder="Open page, e.g. /leagues" />
      <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">
        <input type="checkbox" className="h-4 w-4" checked={sure} onChange={(e) => setSure(e.target.checked)} /> Yes, send to all {phones} phones
      </label>
      <button
        type="button"
        disabled={pending || !sure}
        className="btn-primary w-full !py-2.5"
        onClick={() =>
          start(async () => {
            const r = await adminBroadcast(t, b, u);
            setMsg(r);
            if (r.ok) {
              setSure(false);
              setT("");
              setB("");
            }
          })
        }
      >
        Send notification
      </button>
      {msg && <p className={`text-[13px] font-semibold ${msg.error ? "text-leather" : "text-pitch-deep"}`}>{msg.error ?? msg.ok}</p>}
    </section>
  );
}
