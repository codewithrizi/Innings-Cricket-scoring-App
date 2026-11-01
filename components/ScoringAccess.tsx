"use client";

import { useOptimistic, useTransition } from "react";
import { ClipboardPen } from "lucide-react";
import { setPlayerScoring, setSquadScoring } from "@/app/team-actions";

export interface ScorerRow {
  id: string;
  name: string;
  photoUrl: string | null;
  hasAccount: boolean;
  canScore: boolean;
  isCaptain: boolean;
}

/** Captain picks who can score the team's tournament matches. */
export default function ScoringAccess({ teamId, squadCanScore, players }: { teamId: string; squadCanScore: boolean; players: ScorerRow[] }) {
  const [pending, start] = useTransition();
  const [all, setAll] = useOptimistic(squadCanScore);
  const [rows, setRow] = useOptimistic(players, (cur, upd: { id: string; on: boolean }) => cur.map((p) => (p.id === upd.id ? { ...p, canScore: upd.on } : p)));

  return (
    <section className="metal-card m-4 mb-0">
      <div className="flex items-start gap-3 px-4 pt-4">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pitch/10 text-pitch-deep">
          <ClipboardPen size={18} />
        </span>
        <div>
          <h2 className="text-[16px] font-bold text-ink">Who can score our matches</h2>
          <p className="text-[13px] text-steel-500">They can start scoring or take over scoring on their own phone. You and the tournament admin can always score.</p>
        </div>
      </div>
      <label className="mx-4 mt-3 flex items-center justify-between rounded-xl bg-canvas px-4 py-3">
        <span className="text-[15px] font-semibold text-ink">Everyone in the squad</span>
        <input
          type="checkbox"
          className="h-5 w-5 accent-[#16A34A]"
          checked={all}
          disabled={pending}
          onChange={(e) => {
            const on = e.target.checked;
            start(async () => {
              setAll(on);
              await setSquadScoring(teamId, on);
            });
          }}
        />
      </label>
      <ul className="mt-1 divide-y divide-black/[0.06]">
        {rows
          .filter((p) => !p.isCaptain)
          .map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
              {p.photoUrl ? (
                <img src={p.photoUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-[13px] font-bold text-steel-500">{p.name.slice(0, 1).toUpperCase()}</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-ink">{p.name}</p>
                {!p.hasAccount && <p className="text-[12px] text-steel-500">Needs to join with their Player ID or invite link first</p>}
              </div>
              <input
                type="checkbox"
                aria-label={`${p.name} can score`}
                className="h-5 w-5 accent-[#16A34A] disabled:opacity-30"
                checked={p.hasAccount && (all || p.canScore)}
                disabled={!p.hasAccount || all || pending}
                onChange={(e) => {
                  const on = e.target.checked;
                  start(async () => {
                    setRow({ id: p.id, on });
                    await setPlayerScoring(teamId, p.id, on);
                  });
                }}
              />
            </li>
          ))}
      </ul>
    </section>
  );
}
