"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, ImagePlus } from "lucide-react";
import { registerTeam, withdrawRegistration } from "@/app/registration-actions";

export function CopyText({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className="flex shrink-0 items-center gap-1 rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-[12px] font-bold text-ink"
    >
      {done ? <Check size={14} className="text-pitch-deep" /> : <Copy size={14} />} {done ? "Copied" : "Copy"}
    </button>
  );
}

export default function RegisterTeamForm({ tournamentId, teams, fee }: { tournamentId: string; teams: { id: string; name: string; players: number }[]; fee: number | null }) {
  const router = useRouter();
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
  const [ref, setRef] = useState("");
  const [proof, setProof] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-[13px] font-semibold text-steel-500">Your team</span>
        <select className="field" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.players} players)
            </option>
          ))}
        </select>
      </label>
      {!!fee && (
        <>
          <label className="block">
            <span className="mb-1 block text-[13px] font-semibold text-steel-500">Transaction ID (TID) of your payment</span>
            <input className="field" placeholder="e.g. 0123456789" value={ref} onChange={(e) => setRef(e.target.value)} />
          </label>
          <div className="flex items-center gap-3">
            <label className="flex h-[88px] w-[72px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-black/20 bg-canvas text-steel-500">
              {proof ? <img src={proof} alt="Payment screenshot" className="h-full w-full object-cover" /> : <ImagePlus size={24} />}
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
                  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
                  const c = document.createElement("canvas");
                  c.width = Math.round(bmp.width * k);
                  c.height = Math.round(bmp.height * k);
                  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
                  setProof(c.toDataURL("image/jpeg", 0.8));
                } catch {
                  setMsg({ error: "That file isn't a picture." });
                }
              }} />
            </label>
            <p className="text-[13px] text-steel-500">Add a screenshot of the payment (optional if you wrote the transaction ID).</p>
          </div>
        </>
      )}
      <textarea className="field" rows={2} placeholder="Message to the organiser (optional)" value={message} onChange={(e) => setMessage(e.target.value)} />
      <button
        type="button"
        disabled={pending || !teamId}
        className="btn-primary w-full"
        onClick={() =>
          start(async () => {
            const r = await registerTeam(tournamentId, JSON.stringify({ teamId, paymentRef: ref, proof, message }));
            setMsg(r);
            if (r.ok) router.refresh();
          })
        }
      >
        {pending ? "Registering…" : "Register team"}
      </button>
      {msg && <p className={`text-[13px] font-semibold ${msg.error ? "text-leather" : "text-pitch-deep"}`}>{msg.error ?? msg.ok}</p>}
    </div>
  );
}

export function WithdrawButton({ entryId }: { entryId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!sure) return setSure(true);
        start(async () => {
          await withdrawRegistration(entryId);
          router.refresh();
        });
      }}
      className="text-[13px] font-semibold text-leather"
    >
      {sure ? "Tap again to withdraw" : "Withdraw registration"}
    </button>
  );
}
