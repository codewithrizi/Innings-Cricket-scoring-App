"use client";

import { useOptimistic, useTransition } from "react";
import { ClipboardPen } from "lucide-react";
import { setPlayerScoring, setPlayerStreaming, setSquadScoring } from "@/app/team-actions";

export interface ScorerRow {
  id: string;
  name: string;
  photoUrl: string | null;
  hasAccount: boolean;
  canScore: boolean;
  canStream: boolean;
  isCaptain: boolean;
}

/** Captain picks who can score the team's tournament matches. */
export default function ScoringAccess({ teamId, squadCanScore, players }: { teamId: string; squadCanScore: boolean; players: ScorerRow[] }) {
  const [pending, start] = useTransition();
  const [all, setAll] = useOptimistic(squadCanScore);
  const [rows, setRow] = useOptimistic(players, (cur, upd: { id: string; on: boolean; what: "score" | "stream" }) => cur.map((p) => (p.id === upd.id ? (upd.what === "score" ? { ...p, canScore: upd.on } : { ...p, canStream: upd.on }) : p)));

  return (
    <section className="metal-card m-4 mb-0">
      <div className="flex items-start gap-3 px-4 pt-4">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pitch/10 text-pitch-deep">
          <ClipboardPen size={18} />
        </span>
        <div>
          <h2 className="text-[16px] font-bold text-ink">Who can score and live stream</h2>
          <p className="text-[13px] text-steel-500">Score: they can start or take over scoring on their phone. Live: their scoreboard link (in Larix / OBS) shows our matches. You can always do both.</p>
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
      <div className="flex justify-end gap-5 px-4 pt-3 text-[11px] font-bold text-steel-500">
        <span className="w-9 text-center">Score</span>
        <span className="w-9 text-center">Live</span>
      </div>
      <ul className="divide-y divide-black/[0.06]">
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
                {!p.hasAccount && <p className="text-[12px] text-steel-500">Needs to join with their username or invite link first</p>}
              </div>
              <span className="flex w-9 justify-center">
                <input
                  type="checkbox"
                  aria-label={`${p.name} can score`}
                  className="h-5 w-5 accent-[#16A34A] disabled:opacity-30"
                  checked={p.hasAccount && (all || p.canScore)}
                  disabled={!p.hasAccount || all || pending}
                  onChange={(e) => {
                    const on = e.target.checked;
                    start(async () => {
                      setRow({ id: p.id, on, what: "score" });
                      await setPlayerScoring(teamId, p.id, on);
                    });
                  }}
                />
              </span>
              <span className="ml-5 flex w-9 justify-center">
                <input
                  type="checkbox"
                  aria-label={`${p.name} can live stream`}
                  className="h-5 w-5 accent-[#E3B23C] disabled:opacity-30"
                  checked={p.hasAccount && p.canStream}
                  disabled={!p.hasAccount || pending}
                  onChange={(e) => {
                    const on = e.target.checked;
                    start(async () => {
                      setRow({ id: p.id, on, what: "stream" });
                      await setPlayerStreaming(teamId, p.id, on);
                    });
                  }}
                />
              </span>
            </li>
          ))}
      </ul>
    </section>
  );
}
