"use client";

import { useEffect, useMemo, useState } from "react";
import { Share2, X } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import AwardPoster, { type AwardInput } from "@/components/AwardPoster";
import { missionsFor, TIER_STYLE, fmtNum, type DoneMission } from "@/lib/missions";
import type { CareerNumbers } from "@/lib/badges";

export interface MissionPlayer {
  name: string;
  photo: string | null;
  cut: string | null;
  team: { name: string; shortName: string; color: string; logo: string | null } | null;
}

const SEEN_KEY = "innings:missions-seen";
const ONE: Record<string, string> = { runs: "run", wickets: "wicket", matches: "match", sixes: "six", catches: "catch", wins: "win" };

/** Active missions with progress, finished ones by level, and a share poster for each finished mission. */
export default function MissionsCard({ c, own = false, player }: { c: CareerNumbers; own?: boolean; player: MissionPlayer }) {
  const lines = useMemo(() => missionsFor(c), [c]);
  const done = useMemo(() => lines.flatMap((l) => l.done).sort((a, b) => b.target / (LADDER_MAX[b.stat] || 1) - a.target / (LADDER_MAX[a.stat] || 1)), [lines]);
  const [share, setShare] = useState<DoneMission | null>(null);
  const [party, setParty] = useState<DoneMission | null>(null);

  // A small celebration the first time the owner sees a newly finished mission
  useEffect(() => {
    if (!own || !done.length) return;
    try {
      const seen = new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
      const first = seen.size === 0;
      const fresh = done.filter((d) => !seen.has(d.id));
      localStorage.setItem(SEEN_KEY, JSON.stringify(done.map((d) => d.id)));
      // the very first visit only records what is already done, so old missions don't all celebrate
      if (!first && fresh.length) setParty(fresh[0]);
    } catch {
      /* no storage: skip the celebration */
    }
  }, [own, done]);

  const poster = (d: DoneMission): AwardInput => ({
    kicker: "MISSION COMPLETE",
    headline: `${fmtNum(d.target)} ${d.unit.toUpperCase()}`,
    name: player.name,
    team: player.team?.name ?? "",
    teamShort: player.team?.shortName ?? "",
    color: player.team?.color || "#006A4E",
    teamLogo: player.team?.logo ?? null,
    photo: player.photo,
    cut: player.cut,
    stats: [
      ["Matches", fmtNum(c.matches)],
      ["Runs", fmtNum(c.runs)],
      ["Wickets", fmtNum(c.wickets)],
    ],
    event: `${TIER_STYLE[d.tier].icon} ${d.tier} level`,
    note: "Scored on Innings",
    fileName: `innings-mission-${d.id}`,
  });

  return (
    <section id="missions" className="metal-card m-4 scroll-mt-20">
      <div className="flex items-center justify-between px-4 pt-3">
        <h2 className="text-[16px] font-bold text-ink">Missions</h2>
        <span className="text-[13px] font-semibold text-steel-500">{done.length} done</span>
      </div>

      <ul className="space-y-2 p-4">
        {lines.map((l) => {
          const n = l.next;
          const t = n ? TIER_STYLE[n.tier] : TIER_STYLE.Diamond;
          return (
            <li key={l.stat} className="rounded-xl bg-canvas p-3">
              <div className="flex items-center gap-2">
                <span className="text-[22px] leading-none" aria-hidden>
                  {l.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[14px] text-ink">{n ? `${l.title}: ${fmtNum(n.target)}` : `${l.title}: all done`}</b>
                  <span className="text-[12px] text-steel-500">{n ? `${fmtNum(l.have)} / ${fmtNum(n.target)} · ${fmtNum(n.left)} ${n.left === 1 ? ONE[l.unit] ?? l.unit : l.unit} to go` : `${fmtNum(l.have)} ${l.unit}`}</span>
                </span>
                <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: t.bg, color: t.text, boxShadow: `inset 0 0 0 1px ${t.ring}` }}>
                  {t.icon} {n ? n.tier : "Diamond"}
                </span>
              </div>
              {n && (
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E3E8EC]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(n.progress * 100)} aria-label={`${l.title} mission progress`}>
                  <div className="h-full rounded-full" style={{ width: `${Math.max(3, n.progress * 100)}%`, background: t.ring }} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {done.length > 0 && (
        <>
          <h3 className="px-4 text-[13px] font-bold text-steel-500">Finished</h3>
          <ul className="flex flex-wrap gap-2 px-4 pb-4 pt-2">
            {done.map((d) => {
              const t = TIER_STYLE[d.tier];
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => setShare(d)}
                    className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold"
                    style={{ background: t.bg, color: t.text, boxShadow: `inset 0 0 0 1px ${t.ring}` }}
                    aria-label={`Share ${d.title} mission poster`}
                  >
                    {t.icon} {d.icon} {d.title}
                    <Share2 size={12} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {party && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-6" onClick={() => setParty(null)}>
          <Confetti />
          <div className="relative w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setParty(null)} className="absolute right-3 top-3 rounded-full p-1 text-steel-500" aria-label="Close">
              <X size={18} />
            </button>
            <div className="text-[44px] leading-none">{TIER_STYLE[party.tier].icon}</div>
            <p className="mt-2 text-[13px] font-bold text-steel-500">Mission complete</p>
            <p className="font-display text-[30px] font-extrabold leading-tight text-ink">{party.title}</p>
            <p className="text-[13px] text-steel-500">{party.tier} level</p>
            <button
              type="button"
              onClick={() => {
                setShare(party);
                setParty(null);
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#006A4E] py-3 text-[15px] font-bold text-white"
            >
              <Share2 size={16} /> Share poster
            </button>
          </div>
        </div>
      )}

      <BottomSheet open={!!share} onClose={() => setShare(null)} title={share ? `${share.title} poster` : ""}>
        {share && <AwardPoster key={share.id} input={poster(share)} />}
      </BottomSheet>
    </section>
  );
}

const LADDER_MAX: Partial<Record<keyof CareerNumbers, number>> = { runs: 5000, wickets: 300, matches: 200, sixes: 200, catches: 100, wins: 100 };

/** Light CSS confetti; skipped when the phone asks for less motion. */
function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 1.6 + Math.random() * 1.2,
        color: ["#006A4E", "#E2B33B", "#5BB8DE", "#C98B5A", "#E4572E"][i % 5],
        rot: Math.random() * 360,
      })),
    [],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
      {bits.map((b, i) => (
        <span
          key={i}
          className="absolute top-[-10px] block h-2.5 w-1.5 rounded-sm"
          style={{ left: `${b.left}%`, background: b.color, transform: `rotate(${b.rot}deg)`, animation: `innings-confetti ${b.dur}s ${b.delay}s ease-in forwards` }}
        />
      ))}
      <style>{`@keyframes innings-confetti { to { transform: translateY(105vh) rotate(540deg); opacity: .9 } }`}</style>
    </div>
  );
}
