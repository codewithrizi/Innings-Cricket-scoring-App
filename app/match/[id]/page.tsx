"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Languages, PenLine, Settings2, Share2 } from "lucide-react";
import BallFx from "@/components/BallFx";
import BottomSheet from "@/components/BottomSheet";
import MatchGraphs from "@/components/MatchGraphs";
import OddsPanel from "@/components/OddsPanel";
import { BallDot, ScoreBand, ScoreTables, WinMeter } from "@/components/LiveScore";
import { useMatchChannel, type MatchSnapshot } from "@/hooks/useMatchChannel";
import { useTeamRecords } from "@/hooks/useTeamRecords";
import { commentaryFor, type CommentaryLang } from "@/lib/commentary";
import { loadMatch, type StoredMatch } from "@/lib/local-matches";
import { oddsAllowed, readShowOdds, writeShowOdds } from "@/lib/odds";
import { economy, formatOvers, replay, strikeRate, type BallRecord, type MatchState } from "@/lib/scoring-engine";

type Tab = "live" | "scorecard" | "commentary" | "graphs";
const TABS: { id: Tab; label: string }[] = [
  { id: "live", label: "Live" },
  { id: "scorecard", label: "Scorecard" },
  { id: "commentary", label: "Commentary" },
  { id: "graphs", label: "Graphs" },
];

export default function LiveMatchPage() {
  const { id } = useParams<{ id: string }>();
  const [local, setLocal] = useState<StoredMatch | null>(null);
  const [remote, setRemote] = useState<MatchSnapshot | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<Tab>("live");
  const [lang, setLang] = useState<CommentaryLang>("en");
  const [showOdds, setShowOdds] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fx, setFx] = useState<{ ball: BallRecord | null; nonce: number }>({ ball: null, nonce: 0 });
  const { snapshot, connected } = useMatchChannel(id, "spectator");

  useEffect(() => {
    setLocal(loadMatch(id));
    setShowOdds(readShowOdds());
    try {
      setLang((localStorage.getItem("innings:commentary-lang") as CommentaryLang) || "en");
    } catch {
      /* ignore */
    }
  }, [id]);

  // Database fallback: works on any device even when the realtime socket is quiet.
  useEffect(() => {
    let alive = true;
    const pull = async () => {
      try {
        const r = await fetch(`/api/live/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (r.status === 404) {
          if (alive) setNotFound(true);
          return;
        }
        if (r.ok) {
          const j = (await r.json()) as MatchSnapshot;
          if (alive) {
            setNotFound(false);
            setRemote(j);
          }
        }
      } catch {
        /* offline */
      }
    };
    void pull();
    const t = setInterval(pull, 8000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [id]);

  const source = useMemo(() => {
    const candidates = [snapshot, remote, local ? { setup: local.setup, events: local.events, sentAt: local.updatedAt } : null].filter(Boolean) as MatchSnapshot[];
    return candidates.sort((a, b) => b.events.length - a.events.length || b.sentAt - a.sentAt)[0] ?? null;
  }, [snapshot, remote, local]);

  const state: MatchState | null = useMemo(() => {
    if (!source) return null;
    try {
      return replay(source.setup, source.events);
    } catch {
      return null;
    }
  }, [source]);

  const records = useTeamRecords(state?.setup);

  // Celebrate each new delivery as it arrives.
  const lastSeq = useRef<string | null>(null);
  useEffect(() => {
    if (!state) return;
    const balls = state.innings.flatMap((inn, i) => inn.balls.map((b) => ({ b, key: `${i}-${b.sequence}` })));
    const last = balls[balls.length - 1];
    if (!last) return;
    if (lastSeq.current && lastSeq.current !== last.key) setFx((f) => ({ ball: last.b, nonce: f.nonce + 1 }));
    lastSeq.current = last.key;
  }, [state]);

  const toggleLang = () => {
    const next: CommentaryLang = lang === "en" ? "roman-ur" : "en";
    setLang(next);
    try {
      localStorage.setItem("innings:commentary-lang", next);
    } catch {
      /* ignore */
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: state?.setup.title ?? "Innings", url });
      else await navigator.clipboard.writeText(url);
    } catch {
      /* cancelled */
    }
  };

  if (!state) {
    return (
      <div className="min-h-[70dvh]">
        <header className="navy-band flex items-center gap-2 px-3 py-3">
          <Link href="/matches" aria-label="Back" className="rounded-full p-1.5">
            <ArrowLeft size={22} />
          </Link>
          <span className="text-[17px] font-bold">Live match</span>
        </header>
        <div className="flex flex-col items-center justify-center gap-2 p-10 text-center">
          <span className="h-3 w-3 animate-livepulse rounded-full bg-leather-soft" />
          <p className="text-[17px] font-semibold text-ink">{notFound ? "Match not found" : connected ? "Waiting for the scorer…" : "Connecting to the live feed…"}</p>
          <p className="text-[14px] text-steel-500">{notFound ? "Check the link with the scorer." : "The score appears as soon as the scorer is online."}</p>
        </div>
      </div>
    );
  }

  const allBalls = state.innings.flatMap((inn, idx) => inn.balls.map((b) => ({ b, idx }))).reverse();

  return (
    <div className="pb-6">
      <header className="navy-band sticky top-0 z-30">
        <div className="flex items-center gap-2 px-3 pt-2.5">
          <Link href="/matches" aria-label="Back" className="rounded-full p-1.5 active:bg-white/10">
            <ArrowLeft size={22} />
          </Link>
          <p className="min-w-0 flex-1 truncate text-[17px] font-bold">{state.setup.title}</p>
          <button onClick={toggleLang} aria-label="Commentary language" className="rounded-full px-2 py-1.5 text-[11px] font-bold active:bg-white/10">
            <span className="flex items-center gap-1">
              <Languages size={15} /> {lang === "en" ? "EN" : "UR"}
            </span>
          </button>
          <button onClick={share} aria-label="Share" className="rounded-full p-2 active:bg-white/10">
            <Share2 size={18} />
          </button>
          <button onClick={() => setSettingsOpen(true)} aria-label="Settings" className="rounded-full p-2 active:bg-white/10">
            <Settings2 size={18} />
          </button>
          {local && (
            <Link href={`/match/${id}/score`} aria-label="Score this match" className="rounded-full bg-pitch p-2 text-white">
              <PenLine size={16} />
            </Link>
          )}
        </div>
        <nav className="no-scrollbar flex gap-6 overflow-x-auto px-4 pt-2" aria-label="Match sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative shrink-0 pb-2.5 text-[16px] font-semibold ${tab === t.id ? "text-white" : "text-white/45"}`}
              aria-current={tab === t.id ? "page" : undefined}
            >
              {t.label}
              {tab === t.id && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[#FF5A6E]" />}
            </button>
          ))}
        </nav>
      </header>

      <div className="relative">
        <ScoreBand state={state} />
        <BallFx ball={fx.ball} nonce={fx.nonce} />
      </div>
      {state.result && <div className="bg-white px-4 py-3 text-center text-[16px] font-bold text-pitch">{state.result.summary}</div>}

      {tab === "live" && (
        <>
          <ScoreTables state={state} />
          <div className="mt-2">
            <WinMeter state={state} records={records} />
          </div>
          {showOdds && (
            <div className="mt-2">
              <OddsPanel state={state} records={records} />
            </div>
          )}
          <div className="mt-2 bg-white px-4 py-3">
            <p className="mb-2 text-[15px] font-semibold text-ink">Latest</p>
            <CommentaryList state={state} items={allBalls.slice(0, 6)} lang={lang} />
            <button onClick={() => setTab("commentary")} className="mt-2 text-[13px] font-semibold text-link">
              Full commentary
            </button>
          </div>
        </>
      )}

      {tab === "commentary" && (
        <div className="bg-white px-4 py-3">
          <CommentaryList state={state} items={allBalls.slice(0, 150)} lang={lang} />
        </div>
      )}

      {tab === "scorecard" && <Scorecard state={state} />}

      {tab === "graphs" && (
        <div className="p-3">
          <MatchGraphs state={state} />
        </div>
      )}

      <BottomSheet open={settingsOpen} title="Settings" onClose={() => setSettingsOpen(false)}>
        {oddsAllowed() ? (
        <label className="flex items-center justify-between rounded-xl border border-black/10 bg-white px-5 py-3.5">
          <span>
            <span className="block text-[15px] font-semibold text-ink">Show odds</span>
            <span className="block text-[12px] text-steel-500">Back/lay rate and session runs, calculated from the match</span>
          </span>
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#1A6FE0]"
            checked={showOdds}
            onChange={(e) => {
              setShowOdds(e.target.checked);
              writeShowOdds(e.target.checked);
            }}
          />
        </label>
        ) : (
          <p className="text-[14px] text-steel-500">No settings available.</p>
        )}
      </BottomSheet>
    </div>
  );
}

function CommentaryList({ state, items, lang }: { state: MatchState; items: { b: BallRecord; idx: number }[]; lang: CommentaryLang }) {
  if (items.length === 0) return <p className="py-2 text-[14px] text-steel-500">No balls bowled yet.</p>;
  return (
    <ol className="divide-y divide-black/[0.06]">
      {items.map(({ b, idx }) => (
        <li key={`${idx}-${b.sequence}`} className="flex gap-3 py-3">
          <div className="flex w-10 shrink-0 flex-col items-center gap-1">
            <span className="text-[12px] font-semibold tabular text-steel-500">
              {b.overNumber}.{b.ballInOver}
            </span>
            <BallDot b={b} size="sm" />
          </div>
          <p className="text-[14px] leading-snug text-ink">{commentaryFor(state, idx, b, lang)}</p>
        </li>
      ))}
    </ol>
  );
}

function Scorecard({ state }: { state: MatchState }) {
  const bpo = state.setup.rules.ballsPerOver;
  return (
    <div className="space-y-2 pt-2">
      {state.innings.map((inn) => {
        const team = state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB;
        const batters = Object.values(inn.batters).sort((x, y) => x.orderIndex - y.orderIndex);
        if (batters.length === 0) return null;
        const extras = inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes + inn.extras.penalty;
        const yetToBat = team.players.filter((p) => !inn.batters[p.id]);
        return (
          <section key={inn.number} className="bg-white">
            <div className="flex items-center justify-between bg-navy-2 px-4 py-3 text-white">
              <span className="font-bold">
                {team.name}
                {inn.isSuperOver ? " · Super Over" : ""}
              </span>
              <span className="font-bold tabular">
                {inn.runs}-{inn.wickets} <span className="font-normal text-white/60">({formatOvers(inn.legalBalls, bpo)})</span>
              </span>
            </div>
            <div className="grid grid-cols-[1fr_44px_36px_30px_30px_48px] bg-canvas px-4 py-2 text-[12px] text-steel-500">
              <span>Batter</span>
              <span className="text-right">R</span>
              <span className="text-right">B</span>
              <span className="text-right">4s</span>
              <span className="text-right">6s</span>
              <span className="text-right">SR</span>
            </div>
            {batters.map((bt) => (
              <div key={bt.id} className="grid grid-cols-[1fr_44px_36px_30px_30px_48px] items-center border-b border-black/[0.05] px-4 py-2.5 text-[14px] tabular">
                <div className="min-w-0">
                  <div className="truncate font-medium text-link">{bt.name}</div>
                  <div className="truncate text-[12px] text-steel-500">{bt.dismissal ?? "not out"}</div>
                </div>
                <span className="text-right font-bold text-ink">{bt.runs}</span>
                <span className="text-right text-steel-500">{bt.balls}</span>
                <span className="text-right text-steel-500">{bt.fours}</span>
                <span className="text-right text-steel-500">{bt.sixes}</span>
                <span className="text-right text-steel-500">{strikeRate(bt.runs, bt.balls).toFixed(1)}</span>
              </div>
            ))}
            <div className="flex justify-between border-b border-black/[0.05] px-4 py-2.5 text-[13px]">
              <span className="text-steel-500">Extras</span>
              <span className="text-ink tabular">
                {extras} <span className="text-steel-500">(wd {inn.extras.wides}, nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes})</span>
              </span>
            </div>
            {yetToBat.length > 0 && !inn.isComplete && (
              <p className="border-b border-black/[0.05] px-4 py-2.5 text-[13px] text-steel-500">
                <span className="font-semibold text-ink">Yet to bat: </span>
                {yetToBat.map((p) => p.name).join(", ")}
              </p>
            )}
            <div className="grid grid-cols-[1fr_40px_30px_36px_30px_48px] bg-canvas px-4 py-2 text-[12px] text-steel-500">
              <span>Bowler</span>
              <span className="text-right">O</span>
              <span className="text-right">M</span>
              <span className="text-right">R</span>
              <span className="text-right">W</span>
              <span className="text-right">Econ</span>
            </div>
            {Object.values(inn.bowlers).map((bw) => (
              <div key={bw.id} className="grid grid-cols-[1fr_40px_30px_36px_30px_48px] items-center border-b border-black/[0.05] px-4 py-2.5 text-[14px] tabular">
                <span className="truncate font-medium text-link">{bw.name}</span>
                <span className="text-right text-steel-500">{formatOvers(bw.legalBalls, bpo)}</span>
                <span className="text-right text-steel-500">{bw.maidens}</span>
                <span className="text-right text-steel-500">{bw.runs}</span>
                <span className="text-right font-bold text-ink">{bw.wickets}</span>
                <span className="text-right text-steel-500">{economy(bw.runs, bw.legalBalls, bpo).toFixed(2)}</span>
              </div>
            ))}
            {inn.fallOfWickets.length > 0 && (
              <div className="px-4 py-3 text-[13px] leading-relaxed text-steel-500">
                <span className="font-semibold text-ink">Fall of wickets: </span>
                {inn.fallOfWickets.map((f) => `${f.runs}-${f.wicket} (${inn.batters[f.playerId]?.name.split(" ").slice(-1)[0]}, ${f.overs})`).join(", ")}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
