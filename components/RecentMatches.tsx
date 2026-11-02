"use client";

import Link from "next/link";
import TeamLogo from "@/components/TeamLogo";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteMatch, listMatchIds, loadMatch } from "@/lib/local-matches";
import { formatOvers, replay, type MatchState } from "@/lib/scoring-engine";
import BallIcon from "@/components/BallIcon";

interface Row {
  id: string;
  state: MatchState | null;
  updatedAt: number;
  title: string;
}

export default function RecentMatches({ limit, manage = false }: { limit?: number; manage?: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);

  const refresh = () => {
    const ids = listMatchIds().slice(0, limit ?? 100);
    setRows(
      ids
        .map((id) => {
          const m = loadMatch(id);
          if (!m) return null;
          let state: MatchState | null = null;
          try {
            state = replay(m.setup, m.events);
          } catch {
            state = null;
          }
          return { id, state, updatedAt: m.updatedAt, title: m.setup.title };
        })
        .filter((r): r is Row => r !== null),
    );
  };

  useEffect(refresh, [limit]);

  if (rows === null) return <div className="h-24 animate-pulse rounded-3xl bg-black/[0.03]" />;
  if (rows.length === 0)
    return (
      <div className="rounded-3xl border border-dashed border-black/10 p-6 text-center">
        <p className="text-[15px] font-medium">No matches yet</p>
        <p className="muted mt-1 text-[13px]">Tap the green Score button to begin.</p>
      </div>
    );

  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const s = r.state;
        const live = s && s.phase !== "COMPLETED";
        const bpo = s?.setup.rules.ballsPerOver ?? 6;
        return (
          <li key={r.id} className="metal-card">
            <Link href={live ? `/match/${r.id}/score` : `/match/${r.id}`} className="block p-4 active:bg-black/[0.03]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-steel-300">
                  {s && <BallIcon kind={s.setup.ballType ?? (s.setup.rules.singleBatter ? "PUFF" : "TENNIS")} size={20} />}
                  {r.title}
                </span>
                {live ? (
                  <span className="flex items-center gap-1.5 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-leather">
                    <span className="h-1.5 w-1.5 animate-livepulse rounded-full bg-red-500" /> LIVE
                  </span>
                ) : (
                  <span className="text-[11px] text-steel-500">{new Date(r.updatedAt).toLocaleDateString()}</span>
                )}
              </div>
              {s && (
                <div className="mt-2 space-y-1">
                  {[s.setup.teamA, s.setup.teamB].map((t) => {
                    const inn = s.innings.find((i) => i.battingTeamId === t.id && (i.balls.length > 0 || Object.keys(i.batters).length > 0));
                    return (
                      <div key={t.id} className="flex justify-between text-[15px] tabular">
                        <span className={`flex min-w-0 items-center gap-2 ${s.result?.winnerTeamId === t.id ? "font-bold text-ink" : "text-steel-300"}`}>
                          <TeamLogo team={t} size={22} />
                          <span className="truncate">{t.name}</span>
                        </span>
                        <span className="font-semibold">{inn ? `${inn.runs}/${inn.wickets} (${formatOvers(inn.legalBalls, bpo)})` : "—"}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {s?.result && <p className="mt-2 text-[13px] font-semibold text-pitch-glow">{s.result.summary}</p>}
            </Link>
            {manage && (
              <div className="flex items-center justify-between border-t border-black/[0.06] px-4 py-2">
                <Link href={live ? `/match/${r.id}/score` : `/match/${r.id}`} className="text-[13px] font-semibold text-link">
                  {live ? "Continue scoring" : "View scorecard"}
                </Link>
                <button
                  onClick={() => {
                    if (confirm("Delete this match from this device?")) {
                      deleteMatch(r.id);
                      refresh();
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-leather active:bg-red-500/10"
                  aria-label={`Delete ${r.title}`}
                >
                  <Trash2 size={15} /> Delete
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
