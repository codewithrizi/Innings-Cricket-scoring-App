"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Languages, MonitorPlay, PenLine, Settings2, Share2 } from "lucide-react";
import StreamPanel from "@/components/StreamPanel";
import BallFx from "@/components/BallFx";
import BottomSheet from "@/components/BottomSheet";
import MatchGraphs from "@/components/MatchGraphs";
import RateGraph from "@/components/RateGraph";
import { RATES_ENABLED } from "@/lib/odds";
import { matchPerformers } from "@/lib/awards";
import { useFeatures } from "@/lib/use-features";
import { livePoller } from "@/lib/live-poll";
import { potmPosterAllowed } from "@/app/award-actions";
import Rivalry from "@/components/Rivalry";
import OddsPanel from "@/components/OddsPanel";
import MatchPrefsPanel from "@/components/MatchPrefsSheet";
import { BallDot, ScoreBand, ScoreTables, WinMeter } from "@/components/LiveScore";
import { useMatchChannel, type MatchSnapshot } from "@/hooks/useMatchChannel";
import { useTeamRecords } from "@/hooks/useTeamRecords";
import { type CommentaryLang } from "@/lib/commentary";
import CommentaryFeed from "@/components/CommentaryFeed";
import TeamLogo from "@/components/TeamLogo";
import { StickyAdBar } from "@/components/SafeAdSlot";
import { loadMatch, type StoredMatch } from "@/lib/local-matches";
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [streamOpen, setStreamOpen] = useState(false);
  const [fx, setFx] = useState<{ ball: BallRecord | null; nonce: number }>({ ball: null, nonce: 0 });
  const { snapshot, connected } = useMatchChannel(id, "spectator");

  useEffect(() => {
    setLocal(loadMatch(id));
    try {
      setLang((localStorage.getItem("innings:commentary-lang") as CommentaryLang) || "en");
    } catch {
      /* ignore */
    }
  }, [id]);

  // Database fallback: works on any device even when the realtime socket is quiet.
  useEffect(() => {
    let alive = true;
    const poller = livePoller(id);
    const pull = async () => {
      try {
        const j = await poller.poll();
        if (j === "missing") {
          if (alive) setNotFound(true);
          return;
        }
        if (j && alive) {
          setNotFound(false);
          setRemote(j as MatchSnapshot);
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
  const feat = useFeatures();
  const [potmOk, setPotmOk] = useState(false);
  useEffect(() => {
    void potmPosterAllowed(id).then(setPotmOk).catch(() => undefined);
  }, [id]);
  const canShare = !!feat && (feat.scorecardShare || (feat.potm && potmOk));
  const potm = useMemo(() => (feat?.potm && source && state?.phase === "COMPLETED" ? (matchPerformers({ id, status: "COMPLETED", setup: source.setup, events: source.events }, 1)[0] ?? null) : null), [feat, source, state, id]);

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
      <header className="navy-band sticky top-[var(--top-inset)] z-30">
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
          {canShare && (
            <Link href={`/match/${id}/share`} aria-label="Share scorecard and posters" className="rounded-full p-2 active:bg-white/10">
              <Share2 size={18} />
            </Link>
          )}
          <button onClick={() => setStreamOpen(true)} aria-label="Live stream scoreboard" className="rounded-full p-2 active:bg-white/10">
            <MonitorPlay size={18} />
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
      {potm && (
        <Link href={potmOk ? `/match/${id}/share` : "#"} className="flex items-center gap-3 border-t border-black/[0.05] bg-[#FFF8E1] px-4 py-2.5">
          <span className="text-[20px]">⭐</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold uppercase tracking-wide text-[#7a5a00]">Player of the Match</span>
            <span className="block truncate text-[15px] font-bold text-ink">
              {potm.name} <span className="font-medium text-steel-500">· {potm.line}</span>
            </span>
          </span>
          {potmOk && <span className="shrink-0 rounded-lg bg-[#F2C94C] px-2.5 py-1.5 text-[12px] font-bold text-[#1a1405]">Poster</span>}
        </Link>
      )}
      <div className="border-t border-black/[0.05]">
        <Rivalry a={state.setup.teamA.name} b={state.setup.teamB.name} aShort={state.setup.teamA.shortName} bShort={state.setup.teamB.shortName} exclude={id} />
      </div>
      {state.phase === "INNINGS_BREAK" && !local && (
        <div className="flex items-center gap-3 bg-[#E8F1FF] px-4 py-3">
          <p className="flex-1 text-[13px] leading-snug text-link">Innings break. Want to score the 2nd innings on this phone?</p>
          <Link href={`/match/${id}/takeover`} className="shrink-0 rounded-xl bg-pitch px-3.5 py-2 text-[13px] font-bold text-white">
            Score 2nd innings
          </Link>
        </div>
      )}

      {tab === "live" && (
        <>
          <ScoreTables state={state} />
          <div className="mt-2">
            <WinMeter state={state} records={records} />
          </div>
          {(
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

      {tab === "scorecard" && (
        <>
          <Scorecard state={state} />
          {feat?.scorecardShare && (
            <div className="px-4 pt-3">
              <Link href={`/match/${id}/share`} className="btn-primary w-full">
                <Share2 size={18} /> Share scorecard (image / PDF){feat.potm && potmOk && state.phase === "COMPLETED" ? " & Player of the Match" : ""}
              </Link>
            </div>
          )}
        </>
      )}

      {tab === "graphs" && (
        <div className="p-3">
          <div className="space-y-3">
            {RATES_ENABLED && source && <RateGraph setup={source.setup} events={source.events} finished={state.phase === "COMPLETED"} />}
            <MatchGraphs state={state} />
          </div>
        </div>
      )}

      <StickyAdBar />

      <BottomSheet open={settingsOpen} title="Match preferences" onClose={() => setSettingsOpen(false)}>
        <MatchPrefsPanel />
      </BottomSheet>
      <BottomSheet open={streamOpen} title="Live stream" onClose={() => setStreamOpen(false)}>
        {streamOpen && <StreamPanel matchId={id} />}
      </BottomSheet>
    </div>
  );
}

function CommentaryList({ state, items, lang }: { state: MatchState; items: { b: BallRecord; idx: number }[]; lang: CommentaryLang }) {
  return <CommentaryFeed state={state} items={items} lang={lang} />;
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
              <span className="flex min-w-0 items-center gap-2 font-bold">
                <TeamLogo team={team} size={26} />
                <span className="truncate">
                  {team.name}
                  {inn.isSuperOver ? " · Super Over" : ""}
                </span>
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
