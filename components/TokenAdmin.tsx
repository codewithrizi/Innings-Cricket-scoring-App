"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Check, Copy, Plus } from "lucide-react";
import { createStreamTokens, revokeStreamToken } from "@/app/stream-actions";

export interface TokenRow {
  id: string;
  code: string;
  scope: "MATCH" | "EVENT";
  note: string | null;
  createdAt: string;
  usedAt: string | null;
  usedBy: string | null;
  usedOn: string | null;
  revoked: boolean;
}

const fmt = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" });

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      aria-label="Copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setOk(true);
          setTimeout(() => setOk(false), 1200);
        } catch {}
      }}
      className="rounded-lg p-2 text-link active:bg-black/5"
    >
      {ok ? <Check size={17} className="text-pitch" /> : <Copy size={17} />}
    </button>
  );
}

export default function TokenAdmin({ rows }: { rows: TokenRow[] }) {
  const router = useRouter();
  const [scope, setScope] = useState<"MATCH" | "EVENT">("MATCH");
  const [count, setCount] = useState(1);
  const [note, setNote] = useState("");
  const [made, setMade] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "unused" | "used">("unused");
  const [pending, start] = useTransition();

  const make = () =>
    start(async () => {
      setMsg(null);
      const r = await createStreamTokens(scope, count, note);
      if (r.error) return setMsg(r.error);
      setMade(r.codes ?? []);
      setNote("");
      router.refresh();
    });

  const shown = rows.filter((r) => (filter === "all" ? true : filter === "used" ? !!r.usedAt : !r.usedAt && !r.revoked));
  const unused = rows.filter((r) => !r.usedAt && !r.revoked).length;
  const used = rows.filter((r) => !!r.usedAt).length;

  return (
    <div className="space-y-4 p-4 pb-10">
      <section className="metal-card space-y-3 p-4">
        <h2 className="text-[16px] font-bold text-ink">Make codes</h2>
        <div className="grid grid-cols-2 gap-2">
          {(["MATCH", "EVENT"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)} className={`rounded-xl border px-3 py-2.5 text-[14px] font-semibold ${scope === s ? "border-navy bg-navy text-white" : "border-black/10 bg-white text-ink"}`}>
              {s === "MATCH" ? "1 match" : "Whole tournament / series"}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <label className="w-28 shrink-0">
            <span className="mb-1 block text-[12px] font-semibold text-steel-500">How many</span>
            <input type="number" min={1} max={50} value={count} onChange={(e) => setCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} className="field" />
          </label>
          <label className="flex-1">
            <span className="mb-1 block text-[12px] font-semibold text-steel-500">Note (who it's for)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="e.g. Ali, Model Town Cup" className="field" />
          </label>
        </div>
        {msg && <p className="rounded-xl bg-leather/10 px-3 py-2 text-[13px] font-semibold text-leather">{msg}</p>}
        <button type="button" disabled={pending} onClick={make} className="btn-primary w-full">
          <Plus size={17} /> {pending ? "Making…" : `Make ${count} code${count === 1 ? "" : "s"}`}
        </button>
        {made.length > 0 && (
          <div className="rounded-2xl bg-canvas p-3">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-bold text-ink">New codes</p>
              <CopyBtn text={made.join("\n")} />
            </div>
            <ul className="mt-1 space-y-1">
              {made.map((c) => (
                <li key={c} className="flex items-center justify-between font-mono text-[15px] font-semibold tracking-[1px] text-ink">
                  {c} <CopyBtn text={c} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="metal-card overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-[16px] font-bold text-ink">All codes</h2>
          <span className="text-[12px] text-steel-500">
            {unused} unused · {used} used
          </span>
        </div>
        <div className="flex gap-2 px-4 pt-3">
          {(["unused", "used", "all"] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${filter === f ? "bg-navy text-white" : "bg-canvas text-ink"}`}>
              {f === "unused" ? "Unused" : f === "used" ? "Used" : "All"}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="p-4 text-[13px] text-steel-500">No codes here.</p>
        ) : (
          <ul className="mt-2 divide-y divide-black/[0.06]">
            {shown.map((r) => (
              <li key={r.id} className="flex items-center gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className={`font-mono text-[15px] font-semibold tracking-[1px] ${r.revoked ? "text-steel-500 line-through" : "text-ink"}`}>{r.code}</p>
                  <p className="truncate text-[12px] text-steel-500">
                    {r.scope === "EVENT" ? "Tournament / series" : "1 match"}
                    {r.note ? ` · ${r.note}` : ""} · made {fmt(r.createdAt)}
                  </p>
                  {r.usedAt && (
                    <p className="truncate text-[12px] font-semibold text-pitch-deep">
                      Used {fmt(r.usedAt)}
                      {r.usedBy ? ` by ${r.usedBy}` : ""}
                      {r.usedOn ? ` · ${r.usedOn}` : ""}
                    </p>
                  )}
                  {r.revoked && <p className="text-[12px] font-semibold text-leather">Turned off</p>}
                </div>
                {!r.usedAt && !r.revoked && (
                  <>
                    <CopyBtn text={r.code} />
                    <button
                      type="button"
                      aria-label="Turn off code"
                      onClick={() =>
                        start(async () => {
                          await revokeStreamToken(r.id);
                          router.refresh();
                        })
                      }
                      className="rounded-lg p-2 text-leather active:bg-black/5"
                    >
                      <Ban size={17} />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
