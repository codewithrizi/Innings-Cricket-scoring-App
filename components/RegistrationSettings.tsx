"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { saveRegistrationSettings } from "@/app/registration-actions";
import { PAY_METHODS, type PaymentMethod, type RegistrationSettings as Settings } from "@/lib/registration";

/** Organiser: online registration, entry fee and where to pay. */
export default function RegistrationSettings({ tournamentId, initial }: { tournamentId: string; initial: Settings }) {
  const [s, setS] = useState<Settings>(initial.methods.length ? initial : { ...initial, methods: [{ method: "JazzCash", title: "", account: "" }] });
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const setM = (i: number, patch: Partial<PaymentMethod>) => setS((c) => ({ ...c, methods: c.methods.map((m, k) => (k === i ? { ...m, ...patch } : m)) }));
  const save = (next: Settings) =>
    start(async () => {
      setMsg(await saveRegistrationSettings(tournamentId, JSON.stringify(next)));
    });

  return (
    <section className="metal-card space-y-3 p-4">
      <label className="flex items-center gap-3">
        <span className="flex-1">
          <span className="block text-[15px] font-bold text-ink">Online team registration</span>
          <span className="block text-[12px] text-steel-500">{s.open ? "Open: teams can register and pay from the registration page." : "Closed: only you can add teams."}</span>
        </span>
        <input type="checkbox" className="h-6 w-6 accent-[#16A34A]" checked={s.open} onChange={(e) => setS({ ...s, open: e.target.checked })} />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-steel-500">Entry fee per team (Rs)</span>
          <input className="field" inputMode="numeric" placeholder="0 = free" value={s.entryFee ?? ""} onChange={(e) => setS({ ...s, entryFee: e.target.value ? Math.max(0, Math.floor(Number(e.target.value.replace(/\D/g, "")) || 0)) : null })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-steel-500">Last date to register</span>
          <input className="field" type="date" value={s.deadline} onChange={(e) => setS({ ...s, deadline: e.target.value })} />
        </label>
      </div>

      <div>
        <p className="mb-1 text-[12px] font-semibold text-steel-500">Where teams pay</p>
        <div className="space-y-2">
          {s.methods.map((m, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-black/10 p-2.5">
              <div className="flex gap-2">
                <select className="field !w-auto" value={m.method} onChange={(e) => setM(i, { method: e.target.value as PaymentMethod["method"] })} aria-label="Payment method">
                  {PAY_METHODS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <button type="button" onClick={() => setS({ ...s, methods: s.methods.filter((_, k) => k !== i) })} aria-label="Remove" className="ml-auto rounded-lg p-2 text-steel-500">
                  <Trash2 size={17} />
                </button>
              </div>
              {m.method !== "Cash" && (
                <>
                  <input className="field" placeholder="Account title (name on the account)" value={m.title} onChange={(e) => setM(i, { title: e.target.value })} />
                  <input className="field" placeholder={m.method === "Bank account" ? "Account number or IBAN" : "Mobile number / account"} value={m.account} onChange={(e) => setM(i, { account: e.target.value })} />
                  {m.method === "Bank account" && <input className="field" placeholder="Bank name" value={m.bank ?? ""} onChange={(e) => setM(i, { bank: e.target.value })} />}
                </>
              )}
              {m.method === "Cash" && <input className="field" placeholder="Who to give cash to, e.g. Ali at the ground" value={m.title} onChange={(e) => setM(i, { title: e.target.value })} />}
            </div>
          ))}
        </div>
        {s.methods.length < 4 && (
          <button type="button" onClick={() => setS({ ...s, methods: [...s.methods, { method: "Bank account", title: "", account: "" }] })} className="mt-2 flex items-center gap-1 text-[13px] font-semibold text-link">
            <Plus size={15} /> Add another way to pay
          </button>
        )}
      </div>

      <input className="field" placeholder="Payment link (optional), https://…" value={s.paymentLink} onChange={(e) => setS({ ...s, paymentLink: e.target.value })} />
      <input className="field" placeholder="Prize, e.g. Winner Rs 50,000 + trophy" value={s.prizeInfo} onChange={(e) => setS({ ...s, prizeInfo: e.target.value })} />
      <textarea className="field" rows={3} placeholder="Rules and details for teams (squad size, timing, kit…)" value={s.note} onChange={(e) => setS({ ...s, note: e.target.value })} />
      <input className="field" inputMode="tel" placeholder="Contact WhatsApp number, e.g. 03001234567" value={s.contactPhone} onChange={(e) => setS({ ...s, contactPhone: e.target.value })} />

      <button type="button" disabled={pending} onClick={() => save(s)} className="btn-primary w-full">
        {pending ? "Saving…" : "Save registration"}
      </button>
      {msg && <p className={`text-[13px] font-semibold ${msg.error ? "text-leather" : "text-pitch-deep"}`}>{msg.error ?? msg.ok}</p>}
    </section>
  );
}
