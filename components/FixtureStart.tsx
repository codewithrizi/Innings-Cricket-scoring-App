"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Coins, Lock, Shield } from "lucide-react";
import BallIcon, { BALL_NAME } from "@/components/BallIcon";
import { newId, newScorerKey, saveMatch } from "@/lib/local-matches";
import { validateSetup, type BallKind, type MatchRules, type MatchSetup } from "@/lib/scoring-engine";

export interface FixtureTeam {
  id: string;
  name: string;
  shortName: string;
  logoUrl?: string;
  color?: string;
  players: { id: string; name: string; isWicketKeeper: boolean; userId?: string }[];
}

interface Lineup {
  playing: Set<string>;
  captain: string | null;
  keeper: string | null;
}

/** Pre-match: pick each Playing XI with (C) and (WK), then confirm the toss — lineups lock on start. */
export default function FixtureStart({ fixtureId, tournamentId, title, ball, rules, home, away }: { fixtureId: string; tournamentId: string; title: string; ball: BallKind; rules: MatchRules; home: FixtureTeam; away: FixtureTeam }) {
  const router = useRouter();
  const limit = rules.singleBatter ? 99 : rules.playersPerSide;
  const init = (t: FixtureTeam): Lineup => ({
    playing: new Set(t.players.slice(0, limit).map((p) => p.id)),
    captain: t.players[0]?.id ?? null,
    keeper: t.players.find((p) => p.isWicketKeeper)?.id ?? null,
  });
  const [lineups, setLineups] = useState<Record<string, Lineup>>({ [home.id]: init(home), [away.id]: init(away) });
  const [tossWinner, setTossWinner] = useState(home.id);
  const [decision, setDecision] = useState<"BAT" | "BOWL">("BAT");
  const [error, setError] = useState<string | null>(null);

  const toggle = (teamId: string, pid: string) =>
    setLineups((l) => {
      const cur = l[teamId];
      const playing = new Set(cur.playing);
      if (playing.has(pid)) playing.delete(pid);
      else if (playing.size < limit) playing.add(pid);
      return { ...l, [teamId]: { ...cur, playing } };
    });
  const setRole = (teamId: string, role: "captain" | "keeper", pid: string) => setLineups((l) => ({ ...l, [teamId]: { ...l[teamId], [role]: pid } }));

  const start = () => {
    try {
      const mk = (t: FixtureTeam) => {
        const l = lineups[t.id];
        return {
          id: t.id,
          name: t.name,
          shortName: t.shortName,
          logoUrl: t.logoUrl,
          color: t.color,
          players: t.players.filter((p) => l.playing.has(p.id)).map((p) => ({ id: p.id, name: p.name, userId: p.userId, isCaptain: p.id === l.captain, isWicketKeeper: p.id === l.keeper })),
        };
      };
      const setup: MatchSetup = { matchId: newId("m"), title, ballType: ball, rules, teamA: mk(home), teamB: mk(away), toss: { winnerTeamId: tossWinner, decision } };
      validateSetup(setup);
      const now = Date.now();
      saveMatch({ setup, events: [], createdAt: now, updatedAt: now, scorerKey: newScorerKey(), fixtureId, tournamentId });
      router.push(`/match/${setup.matchId}/score`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-4 p-4 pb-10" data-ball={ball}>
      <div className="metal-card flex items-center gap-3 p-4">
        <BallIcon kind={ball} size={36} />
        <div>
          <p className="font-semibold text-ink">{BALL_NAME[ball]}</p>
          <p className="text-[12px] text-steel-500">
            {rules.oversPerInnings} overs{rules.singleBatter ? " · gully rules" : ` · ${rules.playersPerSide}-a-side`}
          </p>
        </div>
      </div>

      {[home, away].map((t) => {
        const l = lineups[t.id];
        return (
          <section key={t.id} className="metal-card overflow-hidden">
            <div className="flex items-center justify-between bg-navy-2 px-4 py-2.5 text-white">
              <span className="font-bold">{t.name}</span>
              <span className="text-[12px] text-white/70 tabular">
                Playing {l.playing.size}
                {rules.singleBatter ? "" : `/${limit}`}
              </span>
            </div>
            {t.players.length === 0 && <p className="p-4 text-[13px] text-steel-500">This team has no players yet.</p>}
            <ul className="divide-y divide-black/[0.06]">
              {t.players.map((p) => {
                const on = l.playing.has(p.id);
                return (
                  <li key={p.id} className={`flex items-center gap-2 px-4 py-2.5 ${on ? "" : "opacity-50"}`}>
                    <button type="button" onClick={() => toggle(t.id, p.id)} className={`h-6 w-6 shrink-0 rounded-md border-2 ${on ? "border-pitch bg-pitch" : "border-black/20"}`} aria-pressed={on} aria-label={`${p.name} playing`} />
                    <span className="flex-1 truncate text-[14px] text-ink">{p.name}</span>
                    <button type="button" disabled={!on} onClick={() => setRole(t.id, "captain", p.id)} className={`rounded-md px-2 py-1 text-[11px] font-bold ${l.captain === p.id ? "bg-amberx text-navy" : "bg-black/[0.05] text-steel-500"}`}>
                      C
                    </button>
                    {!rules.singleBatter && (
                      <button type="button" disabled={!on} onClick={() => setRole(t.id, "keeper", p.id)} className={`rounded-md px-2 py-1 text-[11px] font-bold ${l.keeper === p.id ? "bg-pitch text-white" : "bg-black/[0.05] text-steel-500"}`}>
                        WK
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <section className="metal-card p-4">
        <p className="flex items-center gap-1.5 text-[14px] font-bold text-ink">
          <Coins size={15} /> Toss won by
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[home, away].map((t) => (
            <button key={t.id} type="button" onClick={() => setTossWinner(t.id)} className={`rounded-xl border px-3 py-3.5 text-[14px] font-semibold ${tossWinner === t.id ? "border-link bg-[#E8F1FF] text-link" : "border-black/10 text-ink"}`}>
              {t.name}
            </button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["BAT", "BOWL"] as const).map((d) => (
            <button key={d} type="button" onClick={() => setDecision(d)} className={`rounded-xl border px-3 py-3.5 text-[14px] font-semibold ${decision === d ? "border-link bg-[#E8F1FF] text-link" : "border-black/10 text-ink"}`}>
              {d === "BAT" ? "Bat first" : "Bowl first"}
            </button>
          ))}
        </div>
      </section>

      <p className="flex gap-2 rounded-xl bg-[#FFF4DC] px-4 py-3 text-[13px] text-amberx-soft">
        <Lock size={16} className="mt-0.5 shrink-0" /> Starting the match locks both Playing XIs, captains and keepers. The score and points table update live.
      </p>
      {error && <p className="rounded-xl bg-leather/10 px-4 py-3 text-[14px] text-leather">{error}</p>}
      <button type="button" onClick={start} className="btn-primary w-full">
        <Shield size={18} /> Confirm toss & start scoring
      </button>
    </div>
  );
}
