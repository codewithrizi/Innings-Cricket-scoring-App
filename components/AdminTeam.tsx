"use client";

import { useState, useTransition } from "react";
import { UserPlus, X } from "lucide-react";
import { grantAdmin, revokeAdmin } from "@/app/admin-actions";

/** Owner only: add or remove admins by username. */
export default function AdminTeam({ admins }: { admins: { id: string; name: string; username: string | null; owner: boolean }[] }) {
  const [u, setU] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="metal-card m-4 mb-0 p-4">
      <h2 className="text-[16px] font-bold text-ink">Admins</h2>
      <p className="text-[13px] text-steel-500">Admins can edit and delete anything. Only you can add or remove them.</p>
      <ul className="mt-3 divide-y divide-black/[0.06]">
        {admins.map((a) => (
          <li key={a.id} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink">
              {a.name} <span className="font-normal text-steel-500">{a.username ? `@${a.username}` : ""}</span>
            </span>
            {a.owner ? (
              <span className="rounded-full bg-[#FFF4DC] px-2.5 py-1 text-[11px] font-bold text-amberx-soft">Owner</span>
            ) : (
              <button type="button" aria-label={`Remove ${a.name}`} disabled={pending} onClick={() => start(async () => setMsg(await revokeAdmin(a.id)))} className="rounded-full p-1.5 text-leather active:bg-black/5">
                <X size={17} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input className="field !py-2.5" value={u} onChange={(e) => setU(e.target.value)} placeholder="@username" aria-label="Username to make admin" autoCapitalize="none" />
        <button type="button" disabled={pending || !u.trim()} onClick={() => start(async () => { const r = await grantAdmin(u); setMsg(r); if (r.ok) setU(""); })} className="flex shrink-0 items-center gap-1 rounded-xl bg-navy px-4 text-[14px] font-bold text-white disabled:opacity-40">
          <UserPlus size={16} /> Add
        </button>
      </div>
      {msg && <p className={`mt-2 text-[13px] font-semibold ${msg.error ? "text-leather" : "text-pitch-deep"}`}>{msg.error ?? msg.ok}</p>}
    </section>
  );
}
