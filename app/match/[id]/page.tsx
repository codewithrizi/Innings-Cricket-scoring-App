"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Languages, PenLine, Radio } from "lucide-react";
import { useMatchChannel } from "@/hooks/useMatchChannel";
import { commentaryFor, type CommentaryLang } from "@/lib/commentary";
import { loadMatch, type StoredMatch } from "@/lib/local-matches";
import { economy, formatOvers, replay, scoreboard, strikeRate, type MatchState } from "@/lib/scoring-engine";

export default function LiveMatchPage() {
  const { id } = useParams<{ id: string }>();
  const [local, setLocal] = useState<StoredMatch | null>(null);
  const [tab, setTab] = useState<"live" | "card">("live");
  const [lang, setLang] = useState<CommentaryLang>("en");
  const { snapshot, connected } = useMatchChannel(id, "spectator");

  useEffect(() => {
    setLocal(loadMatch(id));
    try {
      setLang((localStorage.getItem("innings:commentary-lang") as CommentaryLang) || "en");
    } catch {
      /* ignore */
    }
  }, [id]);

  const source = snapshot ?? (local ? { setup: local.setup, events: local.events, sentAt: local.updatedAt } : null);
  const state: MatchState | null = useMemo(() => {
    if (!source) return null;
    try {
      return replay(source.setup, source.events);
    } catch {
      return null;
    }
  }, [source]);

  const toggleLang = () => {
    const nextLang: CommentaryLang = lang === "en" ? "roman-ur" : "en";
    setLang(nextLang);
    try {
      localStorage.setItem("innings:commentary-lang", nextLang);
    } catch {
      /* ignore */
    }
  };

  if (!state) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 p-8 text-center">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-livepulse rounded-full bg-red-500" />
          <span className="relative h-3 w-3 rounded-full bg-red-500" />
        </span>
        <p className="text-lg font-semibold">{connected ? "Waiting for the scorer…" : "Connecting to live feed…"}</p>
        <p className="muted text-sm">The scoreboard appears as soon as the scorer&apos;s device is online.</p>
      </div>
    );
  }

  const sb = scoreboard(state);
  const bpo = state.setup.rules.ballsPerOver;
  const feed = state.innings
    .flatMap((inn, idx) => inn.balls.map((b) => ({ idx, b })))
    .reverse()
    .slice(0, 60);

  return (
    <div className="px-4 pt-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="label flex items-center gap-1.5">
            {state.phase === "COMPLETED" ? (
              "Result"
            ) : (
              <>
                <span className="h-1.5 w-1.5 animate-livepulse rounded-full bg-red-500" /> Live
              </>
            )}
          </span>
          <h1 className="text-[22px] font-bold tracking-tight">{state.setup.title}</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={toggleLang} aria-label="Commentary language" className="rounded-full bg-white/5 px-3 py-2 text-[11px] font-bold">
            <span className="flex items-center gap-1">
              <Languages size={14} /> {lang === "en" ? "EN" : "UR"}
            </span>
          </button>
          {local && (
            <Link href={`/match/${id}/score`} className="flex items-center gap-1 rounded-full bg-pitch px-3 py-2 text-[12px] font-semibold text-black">
              <PenLine size={14} /> Score
            </Link>
          )}
        </div>
      </div>

      <section className="metal-card mt-4 p-5">
        <div className="flex items-end justify-between">
          <div>
            <span className="label">{sb.battingTeam.name}</span>
            <div className="tabular mt-1 text-[48px] font-bold leading-none">
              {sb.runs}/{sb.wickets}
            </div>
            <span className="tabular text-steel-300">
              {sb.overs}/{sb.maxOvers} ov · CRR {sb.crr.toFixed(2)}
            </span>
          </div>
          <div className="text-right">
            {sb.required && state.phase !== "COMPLETED" ? (
              <>
                <span className="label">Need</span>
                <div className="tabular text-[18px] font-bold text-amberx">
                  {sb.required.runs} off {sb.required.balls}
                </div>
                <span className="tabular text-[12px] text-steel-500">RRR {sb.required.rrr.toFixed(2)}</span>
              </>
            ) : state.phase !== "COMPLETED" ? (
              <>
                <span className="label">Projected</span>
                <div className="tabular text-[18px] font-bold text-pitch">{sb.projected || "—"}</div>
              </>
            ) : null}
          </div>
        </div>
        {state.result && <p className="mt-4 rounded-xl bg-pitch/10 px-3 py-2 text-[15px] font-semibold text-pitch">{state.result.summary}</p>}
        {state.innings.length > 1 && (
          <p className="tabular mt-3 text-[13px] text-steel-500">
            {(state.setup.teamA.id === state.innings[0].battingTeamId ? state.setup.teamA : state.setup.teamB).shortName} {state.innings[0].runs}/{state.innings[0].wickets} (
            {formatOvers(state.innings[0].legalBalls, bpo)})
          </p>
        )}
      </section>

      <div className="mt-4 grid grid-cols-2 rounded-2xl bg-white/5 p-1">
        {(["live", "card"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-xl py-2 text-[13px] font-semibold ${tab === t ? "bg-white/10 text-white" : "text-steel-500"}`}>
            {t === "live" ? "Commentary" : "Scorecard"}
          </button>
        ))}
      </div>

      {tab === "live" ? (
        <ol className="mt-3 space-y-2 pb-6">
          {feed.length === 0 && <li className="muted text-sm">No balls bowled yet.</li>}
          {feed.map(({ idx, b }) => (
            <li key={`${idx}-${b.sequence}`} className="flex gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                  b.isWicket ? "bg-leather text-white" : b.batRuns === 6 ? "bg-amberx text-black" : b.batRuns === 4 ? "bg-pitch text-black" : "bg-white/10"
                }`}
              >
                {b.label}
              </span>
              <div className="min-w-0">
                <span className="tabular text-[11px] text-steel-500">
                  {b.overNumber}.{b.ballInOver} · Inn {idx + 1}
                </span>
                <p className="text-[14px] leading-snug">{commentaryFor(state, idx, b, lang)}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-3 space-y-4 pb-6">
          {state.innings.map((inn) => {
            const team = state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB;
            const batters = Object.values(inn.batters).sort((x, y) => x.orderIndex - y.orderIndex);
            const bowlers = Object.values(inn.bowlers);
            if (batters.length === 0) return null;
            return (
              <section key={inn.number} className="metal-card p-4">
                <div className="flex justify-between">
                  <span className="font-semibold">{team.name}</span>
                  <span className="tabular font-bold">
                    {inn.runs}/{inn.wickets} <span className="text-steel-500">({formatOvers(inn.legalBalls, bpo)})</span>
                  </span>
                </div>
                <table className="mt-3 w-full text-[13px] tabular">
                  <thead className="text-[10px] uppercase tracking-wider text-steel-500">
                    <tr>
                      <th className="text-left font-semibold">Batter</th>
                      <th className="text-right font-semibold">R</th>
                      <th className="text-right font-semibold">B</th>
                      <th className="text-right font-semibold">4s</th>
                      <th className="text-right font-semibold">6s</th>
                      <th className="text-right font-semibold">SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batters.map((bt) => (
                      <tr key={bt.id} className="border-t border-white/[0.04]">
                        <td className="py-1.5">
                          <div className="font-medium">{bt.name}</div>
                          <div className="text-[11px] text-steel-500">{bt.dismissal ?? "not out"}</div>
                        </td>
                        <td className="text-right font-bold">{bt.runs}</td>
                        <td className="text-right">{bt.balls}</td>
                        <td className="text-right">{bt.fours}</td>
                        <td className="text-right">{bt.sixes}</td>
                        <td className="text-right">{strikeRate(bt.runs, bt.balls).toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-[12px] text-steel-500">
                  Extras {inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes + inn.extras.penalty} (wd {inn.extras.wides}, nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes})
                </p>
                <table className="mt-3 w-full text-[13px] tabular">
                  <thead className="text-[10px] uppercase tracking-wider text-steel-500">
                    <tr>
                      <th className="text-left font-semibold">Bowler</th>
                      <th className="text-right font-semibold">O</th>
                      <th className="text-right font-semibold">M</th>
                      <th className="text-right font-semibold">R</th>
                      <th className="text-right font-semibold">W</th>
                      <th className="text-right font-semibold">Econ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bowlers.map((bw) => (
                      <tr key={bw.id} className="border-t border-white/[0.04]">
                        <td className="py-1.5 font-medium">{bw.name}</td>
                        <td className="text-right">{formatOvers(bw.legalBalls, bpo)}</td>
                        <td className="text-right">{bw.maidens}</td>
                        <td className="text-right">{bw.runs}</td>
                        <td className="text-right font-bold">{bw.wickets}</td>
                        <td className="text-right">{economy(bw.runs, bw.legalBalls, bpo).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {inn.fallOfWickets.length > 0 && (
                  <p className="mt-3 text-[12px] leading-relaxed text-steel-500">
                    <span className="font-semibold text-steel-300">FoW: </span>
                    {inn.fallOfWickets.map((f) => `${f.runs}-${f.wicket} (${inn.batters[f.playerId]?.name.split(" ").slice(-1)[0]}, ${f.overs})`).join(", ")}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
      {!connected && (
        <p className="flex items-center justify-center gap-1.5 pb-6 text-[11px] text-steel-700">
          <Radio size={11} /> Showing data saved on this device
        </p>
      )}
    </div>
  );
}
