"use client";

import { useEffect, useState, useTransition } from "react";
import { BadgeCheck, Check, Copy, MessageCircle } from "lucide-react";
import { setViceCaptain } from "@/app/team-actions";

export interface SquadRow {
  id: string;
  name: string;
  photo: string | null;
  linked: boolean;
  role: "TEAM_CAPTAIN" | "VICE_CAPTAIN" | "PLAYER";
  invite: string | null;
}

/** Captain view: pick the vice-captain and send each player their own join link. */
export default function SquadManager({ teamId, teamName, rows, canPickViceCaptain = true }: { teamId: string; teamName: string; rows: SquadRow[]; canPickViceCaptain?: boolean }) {
  const [origin, setOrigin] = useState("");
  const [vc, setVc] = useState(rows.find((r) => r.role === "VICE_CAPTAIN")?.id ?? null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => setOrigin(window.location.origin), []);
  const pick = (id: string) =>
    start(async () => {
      const next = vc === id ? null : id;
      setVc(next);
      await setViceCaptain(teamId, next);
    });
  return (
    <section className="metal-card m-4 mb-0">
      <div className="px-4 pt-4">
        <h2 className="text-[16px] font-bold text-ink">Manage squad</h2>
        <p className="text-[13px] text-steel-500">{canPickViceCaptain ? "Tap VC to pick the vice-captain. " : ""}Send players who haven&apos;t joined their own link: with an account they join in one tap, without one they sign up first and then join.</p>
      </div>
      <ul className="mt-2 divide-y divide-black/[0.06]">
        {rows
          .filter((r) => r.role !== "TEAM_CAPTAIN")
          .map((r) => {
            const url = r.invite ? `${origin}/join-squad/p/${r.invite}` : "";
            return (
              <li key={r.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  {r.photo ? <img src={r.photo} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-[13px] font-bold text-steel-500">{r.name.slice(0, 1).toUpperCase()}</span>}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-[14px] font-semibold text-ink">
                      {r.name}
                      {r.linked && <BadgeCheck size={14} className="text-pitch" aria-label="Joined" />}
                    </p>
                    <p className="text-[12px] text-steel-500">{r.linked ? "Joined" : "Not joined yet"}</p>
                  </div>
                  {canPickViceCaptain ? (
                  <button type="button" disabled={pending} onClick={() => pick(r.id)} aria-pressed={vc === r.id} className={`rounded-full px-3 py-1.5 text-[12px] font-bold ${vc === r.id ? "bg-amberx text-ink" : "bg-canvas text-steel-700"}`}>
                    VC
                  </button>
                  ) : vc === r.id ? (
                    <span className="rounded-full bg-amberx px-3 py-1.5 text-[12px] font-bold text-ink">VC</span>
                  ) : null}
                </div>
                {!r.linked && r.invite && (
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(url);
                          setCopied(r.id);
                          setTimeout(() => setCopied(null), 1500);
                        } catch {}
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-canvas py-2 text-[12px] font-semibold text-ink"
                    >
                      {copied === r.id ? <Check size={14} className="text-pitch" /> : <Copy size={14} />} {copied === r.id ? "Copied" : "Copy join link"}
                    </button>
                    <a href={`https://wa.me/?text=${encodeURIComponent(`${r.name}, join ${teamName} on Innings: ${url}`)}`} target="_blank" rel="noreferrer" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366]/15 py-2 text-[12px] font-semibold text-[#128C4B]">
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                  </div>
                )}
              </li>
            );
          })}
      </ul>
    </section>
  );
}
