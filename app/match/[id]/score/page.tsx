"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowLeftRight, CloudRain, Smartphone, BarChart3, MonitorPlay, Eye, Flag, Languages, MoreVertical, Radio, Sun, Undo2, Volume2, VolumeX, Zap } from "lucide-react";
import BottomSheet, { ChoiceGrid } from "@/components/BottomSheet";
import SafeAdSlot from "@/components/SafeAdSlot";
import BallFx from "@/components/BallFx";
import MatchGraphs from "@/components/MatchGraphs";
import OddsPanel from "@/components/OddsPanel";
import MatchPrefsPanel from "@/components/MatchPrefsSheet";
import StreamPanel from "@/components/StreamPanel";
import { BallDot, ScoreBand, ScoreTables, WinMeter } from "@/components/LiveScore";
import { useTeamRecords } from "@/hooks/useTeamRecords";
import { useSpeech } from "@/hooks/useSpeech";
import { useMatchChannel } from "@/hooks/useMatchChannel";
import { useSyncState } from "@/hooks/useSyncState";
import RainSheet from "@/components/RainSheet";
import { useFeatures } from "@/lib/use-features";
import { MATCHES_HOME, site } from "@/lib/app-links";
import { calloutFor, type CommentaryLang } from "@/lib/commentary";
import CommentaryFeed from "@/components/CommentaryFeed";
import { HANDED_OVER_EVENT, loadMatch, newScorerKey, saveMatch, syncLive, type StoredMatch } from "@/lib/local-matches";
import { showInningsBreakAd, showMatchEndAd } from "@/lib/ads";
import {
  Keypad,
  availableBatters,
  bowlerOptions,
  bowlerQuota,
  currentInnings,
  economy,
  formatOvers,
  replay,
  scoreboard,
  strikeRate,
  tryApply,
  undoLastBall,
  type BallRecord,
  type DismissalType,
  type MatchState,
  type ScoringEvent,
} from "@/lib/scoring-engine";

// ── Small presentational pieces ──────────────────────────────────────────────

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex flex-col items-start">
      <span className="label !text-[10px]">{label}</span>
      <span className={`tabular text-[15px] font-semibold ${accent ? "text-amberx" : "text-steel-100"}`}>{value}</span>
    </div>
  );
}

function BallChip({ b }: { b: BallRecord }) {
  const cls = b.isWicket
    ? "bg-leather text-white border-leather-soft"
    : b.batRuns === 6 && b.extra === "NONE"
      ? "bg-amberx text-black border-amberx-soft"
      : b.batRuns === 4 && b.extra === "NONE"
        ? "bg-pitch text-black border-pitch-glow"
        : b.extra !== "NONE"
          ? "bg-black/[0.06] text-amberx-soft border-black/10"
          : "bg-black/[0.03] text-steel-100 border-black/10";
  return (
    <span className={`flex h-8 min-w-8 shrink-0 animate-pop items-center justify-center rounded-full border px-1.5 text-[12px] font-bold tabular ${cls}`}>
      {b.label}
    </span>
  );
}

const DISMISSALS: { value: DismissalType; label: string }[] = [
  { value: "BOWLED", label: "Bowled" },
  { value: "CAUGHT", label: "Caught" },
  { value: "RUN_OUT", label: "Run Out" },
  { value: "LBW", label: "LBW" },
  { value: "STUMPED", label: "Stumped" },
  { value: "HIT_WICKET", label: "Hit Wicket" },
  { value: "RETIRED_HURT", label: "Retired Hurt" },
  { value: "NET_CATCH", label: "Net Catch" },
];

const GULLY_DISMISSALS: { value: DismissalType; label: string }[] = [
  { value: "BOWLED", label: "Bowled" },
  { value: "CAUGHT", label: "Caught" },
  { value: "WALL_CATCH", label: "Wall catch (1 hand)" },
  { value: "STUMPED", label: "Stumped" },
  { value: "BODY_HIT", label: "Body hit" },
  { value: "RUN_OUT", label: "Run Out" },
  { value: "RETIRED_HURT", label: "Retired Hurt" },
];

const LANG_KEY = "innings:commentary-lang";

// ── Page ─────────────────────────────────────────────────────────────────────

export default function ScoreMatchPage() {
  const params = useParams<{ id: string }>();
  // "/match/offline/score#<id>" is the saved score screen used to start a match without internet
  const [hashId, setHashId] = useState<string | null>(null);
  useEffect(() => {
    if (params.id === "offline") setHashId(decodeURIComponent(window.location.hash.slice(1)) || "");
  }, [params.id]);
  if (params.id !== "offline") return <ScoreMatch matchId={params.id} />;
  if (hashId === null) return null;
  return <ScoreMatch matchId={hashId} />;
}

function ScoreMatch({ matchId }: { matchId: string }) {

  const [stored, setStored] = useState<StoredMatch | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<CommentaryLang>("en");
  const [highContrast, setHighContrast] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [streamOpen, setStreamOpen] = useState(false);
  const { speak, muted, toggleMute } = useSpeech();

  const [wicketOpen, setWicketOpen] = useState(false);
  const [nbOpen, setNbOpen] = useState(false);
  const [wdOpen, setWdOpen] = useState(false);
  const [sixOutOpen, setSixOutOpen] = useState(false);
  const [byeOpen, setByeOpen] = useState<null | "BYE" | "LEG_BYE">(null);
  const [moreRunsOpen, setMoreRunsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [graphOpen, setGraphOpen] = useState(false);
  const [endConfirm, setEndConfirm] = useState(false);
  const [abandonConfirm, setAbandonConfirm] = useState(false);
  const [rainOpen, setRainOpen] = useState(false);
  const feat = useFeatures();
  const [breakAck, setBreakAck] = useState(false);
  const [handedOver, setHandedOver] = useState(false);
  const [fx, setFx] = useState<{ ball: BallRecord | null; nonce: number }>({ ball: null, nonce: 0 });

  useEffect(() => {
    let m = loadMatch(matchId);
    if (m && !m.scorerKey) {
      m = { ...m, scorerKey: newScorerKey() };
      saveMatch(m);
    }
    setStored(m);
    setLoaded(true);
    if (m) syncLive(m, true);
    try {
      setLang((localStorage.getItem(LANG_KEY) as CommentaryLang) || "en");
    } catch {
      /* ignore */
    }
    setHighContrast(document.documentElement.dataset.contrast === "high");
  }, [matchId]);

  const phaseRef = useRef<string | null>(null);
  const phaseKey = stored ? `${stored.events.length}` : "";
  // Check now and then whether another phone took over (most likely at the innings break).
  useEffect(() => {
    const key = stored?.scorerKey;
    const phaseNow = phaseRef.current;
    if (!key || handedOver || phaseNow === "COMPLETED") return;
    let stop = false;
    const check = async () => {
      const r = await fetch(`/api/live/${encodeURIComponent(matchId)}/takeover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkOnly: true, myKey: key }),
      }).catch(() => null);
      if (!r || !r.ok || stop) return; // offline or not online yet: keep scoring here
      const d = (await r.json()) as { isScorer?: boolean };
      if (d.isScorer === false) setHandedOver(true);
    };
    const t = setInterval(check, phaseNow === "INNINGS_BREAK" ? 5000 : 20000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [matchId, stored?.scorerKey, phaseKey, handedOver]);

  // Another phone took over scoring → lock this one.
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail === matchId) setHandedOver(true);
    };
    window.addEventListener(HANDED_OVER_EVENT, on);
    return () => window.removeEventListener(HANDED_OVER_EVENT, on);
  }, [matchId]);

  const { state, replayError } = useMemo((): { state: MatchState | null; replayError: string | null } => {
    if (!stored) return { state: null, replayError: null };
    try {
      return { state: replay(stored.setup, stored.events), replayError: null };
    } catch (e) {
      return { state: null, replayError: e instanceof Error ? e.message : String(e) };
    }
  }, [stored]);

  const records = useTeamRecords(stored?.setup);
  phaseRef.current = state?.phase ?? null;

  const storedRef = useRef(stored);
  storedRef.current = stored;
  const { sync, online, stuck } = useSyncState(matchId);
  useEffect(() => {
    // Only the score/commentary area scrolls; the keypad stays put
    const html = document.documentElement, body = document.body;
    const prev = [html.style.overflow, body.style.overflow];
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev[0];
      body.style.overflow = prev[1];
    };
  }, []);
  const { publish, connected, viewers } = useMatchChannel(matchId, "scorer", () =>
    storedRef.current ? { setup: storedRef.current.setup, events: storedRef.current.events, sentAt: Date.now() } : null,
  );

  const persist = useCallback(
    (next: StoredMatch) => {
      if (handedOverRef.current) return;
      setStored(next);
      saveMatch(next);
      publish({ setup: next.setup, events: next.events, sentAt: Date.now() });
      syncLive(next);
    },
    [publish],
  );
  const handedOverRef = useRef(false);
  handedOverRef.current = handedOver;

  const commit = useCallback(
    (ev: ScoringEvent) => {
      if (!stored) return;
      const res = tryApply(stored.setup, stored.events, ev);
      if (!res.ok) {
        setError(res.error);
        navigator.vibrate?.([30, 40, 30]);
        return;
      }
      setError(null);
      const prevIdx = state?.currentInningsIndex ?? 0;
      persist({ ...stored, events: res.events, updatedAt: Date.now() });
      navigator.vibrate?.(12);
      if (ev.kind === "DELIVERY") {
        const inn = res.state.innings[prevIdx];
        const ball = inn.balls[inn.balls.length - 1];
        if (ball) {
          speak(calloutFor(ball));
          setFx((f) => ({ ball, nonce: f.nonce + 1 }));
        }
        // This phone bowled the last ball: one full-screen ad at the end of the match
        if (res.state.phase === "COMPLETED") setTimeout(() => void showMatchEndAd(), 2500);
        if (res.state.phase === "INNINGS_BREAK" && prevIdx === 0) {
          setBreakAck(false);
          // This phone finished the 1st innings: it gets the one break ad if it also starts the 2nd.
          try {
            sessionStorage.setItem(`innings:break-ad:${matchId}`, "1");
          } catch {}
        }
      }
      if (ev.kind === "SUPER_OVER") setBreakAck(true);
    },
    [stored, state, persist, speak, matchId],
  );

  const undo = useCallback(() => {
    if (!stored || stored.events.length === 0) return;
    persist({ ...stored, events: undoLastBall(stored.events), updatedAt: Date.now() });
    setError(null);
    speak("Ball undone");
    navigator.vibrate?.([10, 30, 10]);
  }, [stored, persist, speak]);

  const toggleLang = () => {
    const next: CommentaryLang = lang === "en" ? "roman-ur" : "en";
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      /* ignore */
    }
  };

  const toggleContrast = () => {
    const next = !highContrast;
    setHighContrast(next);
    if (next) document.documentElement.dataset.contrast = "high";
    else delete document.documentElement.dataset.contrast;
    try {
      localStorage.setItem("innings:contrast", next ? "high" : "normal");
    } catch {
      /* ignore */
    }
  };


  if (!loaded) return <div className="p-6 text-steel-500">Loading…</div>;
  if (!stored || !state) {
    return (
      <div className="flex min-h-[80dvh] flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-lg font-semibold">Match not found on this device</p>
        <p className="muted text-sm">{replayError ?? error ?? "Scoring data is stored on the device that started the match."}</p>
        <div className="flex gap-3">
          <Link href="/score" className="btn-primary">
            Start a match
          </Link>
          <Link href={site(`/match/${matchId}`)} className="btn-ghost">
            Watch live
          </Link>
        </div>
      </div>
    );
  }

  const inn = currentInnings(state);
  const inningsIdx = state.currentInningsIndex;
  const lastBall = inn.balls[inn.balls.length - 1];
  const prevInnings = inningsIdx > 0 ? state.innings[inningsIdx - 1] : null;
  const commentaryBalls = [...state.innings.flatMap((i, idx) => i.balls.map((b) => ({ b, idx })))].slice(-3).reverse();
  const canScore = state.phase === "IN_PLAY";
  const gully = !!state.setup.rules.singleBatter;
  void lastBall;
  void prevInnings;

  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--top-inset)] z-30 flex flex-col overflow-hidden overscroll-none bg-canvas">
      {/* ── App bar ─────────────────────────────────────────── */}
      <header className="navy-band flex shrink-0 items-center gap-2 px-3 py-2.5">
        <Link href={MATCHES_HOME} aria-label="Back" className="rounded-full p-1.5 active:bg-white/10">
          <ArrowLeft size={22} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-bold">{state.setup.title}</p>
          <p className="flex items-center gap-1.5 text-[11px] text-white/60">
            {!online || stuck ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-amberx" /> {online ? "Weak internet · saved on this phone, uploading…" : "No internet · saved on this phone, uploads when online"}
              </>
            ) : connected ? (
              <>
                <span className="h-1.5 w-1.5 animate-livepulse rounded-full bg-[#FF5A6E]" /> Live · <Eye size={11} /> {viewers} watching
              </>
            ) : (
              <>
                <Radio size={11} /> {sync === "uploading" ? "Uploading…" : "Saved online"}
              </>
            )}
          </p>
        </div>
        <button onClick={toggleLang} aria-label="Commentary language" className="rounded-full px-2 py-1.5 text-[11px] font-bold active:bg-white/10">
          <span className="flex items-center gap-1">
            <Languages size={15} />
            {lang === "en" ? "EN" : "UR"}
          </span>
        </button>
        <button onClick={toggleMute} aria-label={muted ? "Unmute callouts" : "Mute callouts"} className="rounded-full p-2 active:bg-white/10">
          {muted ? <VolumeX size={18} className="text-white/50" /> : <Volume2 size={18} />}
        </button>
        <button onClick={() => setGraphOpen(true)} aria-label="Match graphs" className="rounded-full p-2 active:bg-white/10">
          <BarChart3 size={18} />
        </button>
        <button onClick={() => setMenuOpen(true)} aria-label="More" className="rounded-full p-2 active:bg-white/10">
          <MoreVertical size={18} />
        </button>
      </header>

      {/* ── Scrollable live view ────────────────────────────── */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="relative">
          <ScoreBand state={state} />
          <BallFx ball={fx.ball} nonce={fx.nonce} />
        </div>
        <ScoreTables state={state} />
        <div className="mt-2 bg-white px-4 py-3">
          {commentaryBalls.length === 0 ? (
            <p className="text-[13px] text-steel-500">Ready to score. First ball coming up.</p>
          ) : (
<CommentaryFeed state={state} items={commentaryBalls} lang={lang} compact />
          )}
        </div>
        <div className="mt-2">
          <WinMeter state={state} records={records} />
        </div>
        {(
          <div className="mt-2">
            <OddsPanel state={state} records={records} />
          </div>
        )}
        <div className="h-3" />
      </div>

      {/* ── Keypad (fixed area); the banner sits under it at the bottom of the screen, ≥24px below the keys ───── */}
      <section className="keypad-console shrink-0 rounded-t-[22px] px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_-12px_rgba(0,0,0,.45)]" aria-label="Scoring keypad">
        {error && (
          <div role="alert" className="mb-2 rounded-lg bg-[#FFF4DC] px-3 py-1.5 text-[13px] font-semibold text-[#7a5a00]">
            {error}
          </div>
        )}
        {gully ? (
          <div className="grid grid-cols-4 gap-2">
            <KeyBtn sub="Dot" disabled={!canScore} onClick={() => commit(Keypad.runs(0))}>
              •
            </KeyBtn>
            <KeyBtn disabled={!canScore} onClick={() => commit(Keypad.runs(1))} title="Ball touched the bat">
              <span className="flex flex-col items-center leading-none">
                1<span className="key-sub">Touch</span>
              </span>
            </KeyBtn>
            <KeyBtn tone="four" sub="Four" disabled={!canScore} onClick={() => commit(Keypad.runs(4))}>
              4
            </KeyBtn>
            <KeyBtn tone="extra" sub="Wide" disabled={!canScore} onClick={() => commit(Keypad.wide())}>
              WD
            </KeyBtn>
            <KeyBtn tone="wicket" sub="Six is out" className="col-span-2" disabled={!canScore} onClick={() => setSixOutOpen(true)} title="Six is out">
              6 OUT
            </KeyBtn>
            <KeyBtn tone="wicket" sub="Out" className="col-span-2" disabled={!canScore} onClick={() => setWicketOpen(true)}>
              Wicket
            </KeyBtn>
            <KeyBtn tone="undo" sub="Last ball" className="col-span-4" disabled={stored.events.length === 0} onClick={undo}>
              <Undo2 size={20} /> Undo
            </KeyBtn>
          </div>
        ) : (
          <>
            <div className="mb-2 grid grid-cols-4 gap-2">
              <button disabled={!canScore} onClick={() => setMoreRunsOpen(true)} className="chip-dark flex items-center justify-center gap-1 py-2 text-[13px] font-bold" title="5 or 7 runs, overthrows">
                5 / 7
              </button>
              <button disabled={!canScore} onClick={() => commit({ kind: "SWAP_STRIKE" })} className="chip-dark flex items-center justify-center gap-1 py-2 text-[13px] font-semibold">
                <ArrowLeftRight size={15} /> Swap
              </button>
              <button disabled={!canScore} onClick={() => setByeOpen("BYE")} className="chip-dark flex items-center justify-center py-2 text-[13px] font-semibold">
                Bye
              </button>
              <button disabled={!canScore} onClick={() => setByeOpen("LEG_BYE")} className="chip-dark flex items-center justify-center py-2 text-[13px] font-semibold">
                Leg bye
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {([0, 1, 2, 3] as const).map((n) => (
                <KeyBtn key={n} sub={["Dot", "Single", "Double", "Triple"][n]} disabled={!canScore} onClick={() => commit(Keypad.runs(n))}>
                  {n === 0 ? "•" : n}
                </KeyBtn>
              ))}
              <KeyBtn tone="four" sub="Four" disabled={!canScore} onClick={() => commit(Keypad.runs(4))}>
                4
              </KeyBtn>
              <KeyBtn tone="six" sub="Six" disabled={!canScore} onClick={() => commit(Keypad.runs(6))}>
                6
              </KeyBtn>
              <KeyBtn tone="extra" sub="Wide" disabled={!canScore} onClick={() => commit(Keypad.wide())} onLongPress={() => setWdOpen(true)} title="Long-press to add runs taken on a wide">
                WD
              </KeyBtn>
              <KeyBtn tone="extra" sub="No ball" disabled={!canScore} onClick={() => setNbOpen(true)}>
                NB
              </KeyBtn>
              <KeyBtn tone="wicket" sub="Out" className="col-span-2" disabled={!canScore} onClick={() => setWicketOpen(true)}>
                Wicket
              </KeyBtn>
              <KeyBtn tone="undo" sub="Last ball" className="col-span-2" disabled={stored.events.length === 0} onClick={undo}>
                <Undo2 size={20} /> Undo
              </KeyBtn>
            </div>
          </>
        )}
        <SafeAdSlot />
      </section>

      {/* ── Flow sheets ─────────────────────────────────────── */}
      <OpenersSheet state={state} open={state.phase === "AWAITING_OPENERS" || (state.phase === "INNINGS_BREAK" && (breakAck || inn.isSuperOver === true))} onConfirm={(e) => commit(e)} />
      <InningsBreakSheet
        state={state}
        open={state.phase === "INNINGS_BREAK" && !breakAck && !inn.isSuperOver && !handedOver}
        onContinue={() => {
          setBreakAck(true);
          let mine = false;
          try {
            mine = sessionStorage.getItem(`innings:break-ad:${matchId}`) === "1";
            sessionStorage.removeItem(`innings:break-ad:${matchId}`);
          } catch {}
          // A phone that took over at the break never sees this ad.
          if (mine) void showInningsBreakAd();
        }}
        onUndo={undo}
      />
      <BottomSheet open={handedOver} dismissible={false} title="This phone is no longer scoring" subtitle="Another phone took over, or the admin reset this match. This phone can't add balls any more.">
        <div className="space-y-2">
          <Link href={site(`/match/${matchId}`)} className="btn-primary w-full">
            <Eye size={17} /> Watch live
          </Link>
          <Link href={site(`/match/${matchId}/takeover`)} className="btn-ghost w-full">
            <ArrowLeftRight size={17} /> Take back scoring
          </Link>
        </div>
      </BottomSheet>
      <BowlerSheet state={state} open={state.phase === "AWAITING_BOWLER"} onPick={(id) => commit({ kind: "SET_BOWLER", bowlerId: id })} onUndo={undo} />
      <NewBatterSheet state={state} open={state.phase === "AWAITING_BATTER"} onPick={(id) => commit({ kind: "REPLACE_BATTER", outgoingId: "", incomingId: id })} />
      <TieSheet state={state} open={state.phase === "TIE_DECISION"} onSuperOver={() => commit({ kind: "SUPER_OVER" })} onAcceptTie={() => commit({ kind: "ACCEPT_TIE" })} onUndo={undo} />
      <WicketSheet
        state={state}
        open={wicketOpen}
        onClose={() => setWicketOpen(false)}
        onConfirm={(e) => {
          setWicketOpen(false);
          commit(e);
        }}
      />
      <SixOutSheet
        state={state}
        open={sixOutOpen}
        onClose={() => setSixOutOpen(false)}
        onConfirm={(e) => {
          setSixOutOpen(false);
          commit(e);
        }}
      />
      <BottomSheet open={moreRunsOpen} title="More runs" subtitle="Runs off the bat including overthrows. These are not boundaries." onClose={() => setMoreRunsOpen(false)}>
        <div className="grid grid-cols-2 gap-2">
          {([5, 7] as const).map((n) => (
            <KeyBtn
              key={n}
              onClick={() => {
                setMoreRunsOpen(false);
                commit(Keypad.runs(n));
              }}
            >
              <span className="flex flex-col items-center leading-none">
                {n}
                <span className="mt-1 font-sans text-[11px] font-bold text-steel-500">{n === 5 ? "e.g. 1 + 4 overthrow" : "e.g. 3 + 4 overthrow"}</span>
              </span>
            </KeyBtn>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={nbOpen} title="No ball" subtitle="Runs off the bat (no-ball penalty is added automatically)" onClose={() => setNbOpen(false)}>
        <div className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
            <KeyBtn
              key={n}
              tone={n === 4 ? "four" : n === 6 ? "six" : undefined}
              onClick={() => {
                setNbOpen(false);
                commit(Keypad.noBall(n));
              }}
            >
              {n === 0 ? "NB" : `NB+${n}`}
            </KeyBtn>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={wdOpen} title="Wide + runs" subtitle="Runs completed by the batters on the wide" onClose={() => setWdOpen(false)}>
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <KeyBtn
              key={n}
              tone="extra"
              onClick={() => {
                setWdOpen(false);
                commit(Keypad.wide(n));
              }}
            >
              {n === 0 ? "WD" : `+${n}`}
            </KeyBtn>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={byeOpen !== null} title={byeOpen === "LEG_BYE" ? "Leg byes" : "Byes"} subtitle="Runs completed" onClose={() => setByeOpen(null)}>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3, 4, 5, 7].map((n) => (
            <KeyBtn
              key={n}
              onClick={() => {
                const kind = byeOpen;
                setByeOpen(null);
                commit(kind === "LEG_BYE" ? Keypad.legBye(n) : Keypad.bye(n));
              }}
            >
              {n}
            </KeyBtn>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={graphOpen} title="Match graphs" subtitle="Last over, runs per over and worm" onClose={() => setGraphOpen(false)}>
        <MatchGraphs state={state} />
      </BottomSheet>
      <BottomSheet open={prefsOpen} title="Match preferences" onClose={() => setPrefsOpen(false)}>
        <MatchPrefsPanel />
      </BottomSheet>
      <BottomSheet open={streamOpen} title="Live stream" onClose={() => setStreamOpen(false)}>
        {streamOpen && <StreamPanel matchId={matchId} />}
      </BottomSheet>
      <BottomSheet open={menuOpen} title="Match options" onClose={() => setMenuOpen(false)}>
        <div className="space-y-2">
          <button onClick={toggleContrast} className="btn-ghost w-full justify-start">
            <Sun size={18} /> Sunlight mode: {highContrast ? "On" : "Off"}
          </button>
          <button onClick={() => { setMenuOpen(false); setPrefsOpen(true); }} className="btn-ghost w-full justify-start">
            <BarChart3 size={18} /> Match preferences
          </button>
          <button onClick={() => { setMenuOpen(false); setStreamOpen(true); }} className="btn-ghost w-full justify-start">
            <MonitorPlay size={18} /> Live stream scoreboard
          </button>
          <button disabled={state.phase === "COMPLETED"} onClick={() => setEndConfirm(true)} className="btn-ghost w-full justify-start text-leather disabled:opacity-40">
            <Flag size={18} /> End innings
          </button>
          {feat?.rainRule && state.currentInningsIndex <= 1 && !state.innings[state.currentInningsIndex]?.isSuperOver && (
            <button disabled={state.phase === "COMPLETED" || state.phase === "TIE_DECISION"} onClick={() => { setMenuOpen(false); setRainOpen(true); }} className="btn-ghost w-full justify-start disabled:opacity-40">
              <CloudRain size={18} /> Rain / lost time: cut overs
            </button>
          )}
          <button disabled={state.phase === "COMPLETED"} onClick={() => setAbandonConfirm(true)} className="btn-ghost w-full justify-start text-leather disabled:opacity-40">
            <CloudRain size={18} /> Abandon match (no result)
          </button>
        </div>
      </BottomSheet>
      {rainOpen && <RainSheet open={rainOpen} onClose={() => setRainOpen(false)} state={state} onCommit={commit} />}
      <BottomSheet open={abandonConfirm} title="Abandon this match?" subtitle="Rain, bad light or no time left. The match ends as a no result: in a league each team gets 1 point and it doesn't count for net run rate." onClose={() => setAbandonConfirm(false)}>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost" onClick={() => setAbandonConfirm(false)}>
            Keep playing
          </button>
          <button
            className="inline-flex items-center justify-center rounded-xl bg-leather px-5 py-3.5 text-[15px] font-bold text-white"
            onClick={() => {
              setAbandonConfirm(false);
              setMenuOpen(false);
              commit({ kind: "END_INNINGS", reason: "ABANDONED" });
            }}
          >
            Abandon match
          </button>
        </div>
      </BottomSheet>
      <BottomSheet open={endConfirm} title="End this innings?" subtitle="Use this if the batting side declares or play stops. You can undo afterwards." onClose={() => setEndConfirm(false)}>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost" onClick={() => setEndConfirm(false)}>
            Keep playing
          </button>
          <button
            className="inline-flex items-center justify-center rounded-xl bg-leather px-5 py-3.5 text-[15px] font-bold text-white"
            onClick={() => {
              setEndConfirm(false);
              setMenuOpen(false);
              commit({ kind: "END_INNINGS", reason: "DECLARED" });
            }}
          >
            End innings
          </button>
        </div>
      </BottomSheet>
      <ResultSheet state={state} open={state.phase === "COMPLETED"} matchId={matchId} onUndo={undo} />
    </div>
  );
}

function TieSheet({ state, open, onSuperOver, onAcceptTie, onUndo }: { state: MatchState; open: boolean; onSuperOver: () => void; onAcceptTie: () => void; onUndo: () => void }) {
  const n = state.innings.length;
  const a = state.innings[n - 2];
  const b = state.innings[n - 1];
  const supers = (n - 2) / 2;
  return (
    <BottomSheet open={open} dismissible={false} title={supers > 0 ? "Super Over tied!" : "Match tied!"} subtitle={`Both sides on ${b?.runs ?? a?.runs ?? 0}. How do you want to finish?`}>
      <div className="space-y-2">
        <button onClick={onSuperOver} className="flex w-full items-center gap-3 rounded-xl bg-[#7C3AED] px-5 py-4 text-left text-white active:scale-[0.99]">
          <Zap size={22} />
          <span>
            <span className="block text-[16px] font-bold">Play {supers > 0 ? "another " : "a "}Super Over</span>
            <span className="block text-[12px] text-white/80">1 over each · 2 wickets · side batting second bats first</span>
          </span>
        </button>
        <button onClick={onAcceptTie} className="btn-ghost w-full justify-start">
          <Flag size={18} /> End the match as a tie
        </button>
        <button onClick={onUndo} className="w-full py-2 text-[13px] font-semibold text-steel-500">
          Undo last ball
        </button>
      </div>
    </BottomSheet>
  );
}

// ── Keypad button ────────────────────────────────────────────────────────────

function KeyBtn({
  children,
  sub,
  onClick,
  onLongPress,
  disabled,
  tone,
  className = "",
  title,
}: {
  children: React.ReactNode;
  /** small label under the main text, e.g. FOUR */
  sub?: string;
  onClick: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  tone?: "four" | "six" | "extra" | "wicket" | "undo";
  className?: string;
  title?: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longFired = useRef(false);
  const ref = useRef<HTMLButtonElement>(null);
  const look: Record<string, { cls: string; edge: string }> = {
    run: { cls: "bg-[linear-gradient(180deg,#2b4a40,#1d362e)] text-white", edge: "#0d1f19" },
    four: { cls: "bg-[linear-gradient(180deg,#22c58b,#0e8f62)] text-white", edge: "#06573b" },
    six: { cls: "bg-[linear-gradient(180deg,#9b6cff,#6d3be6)] text-white", edge: "#3f1f99" },
    extra: { cls: "bg-[linear-gradient(180deg,#ffd76a,#f2b729)] text-[#2a1d00]", edge: "#a87a0c" },
    wicket: { cls: "bg-[linear-gradient(180deg,#ff5d6c,#d42c42)] text-white", edge: "#8a1424" },
    undo: { cls: "bg-[linear-gradient(180deg,#3a4643,#2a3431)] text-white/85", edge: "#151c1a" },
  };
  const l = look[tone ?? "run"];

  const start = (e: React.PointerEvent<HTMLButtonElement>) => {
    // light flash where the finger touched
    const b = ref.current;
    if (b && !disabled) {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--px", `${e.clientX - r.left}px`);
      b.style.setProperty("--py", `${e.clientY - r.top}px`);
      b.classList.add("flash");
      requestAnimationFrame(() => requestAnimationFrame(() => b.classList.remove("flash")));
    }
    if (!onLongPress || disabled) return;
    longFired.current = false;
    timer.current = setTimeout(() => {
      longFired.current = true;
      onLongPress();
    }, 450);
  };
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  return (
    <button
      ref={ref}
      type="button"
      title={title}
      aria-label={title ? `${typeof children === "string" ? children : ""} — ${title}` : undefined}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={clear}
      onPointerLeave={clear}
      onContextMenu={(e) => onLongPress && e.preventDefault()}
      onClick={() => {
        if (longFired.current) {
          longFired.current = false;
          return;
        }
        try {
          // small buzz; stronger for big moments
          navigator.vibrate?.(tone === "wicket" || tone === "six" ? [18, 40, 18] : tone === "four" ? 22 : 12);
        } catch {
          /* no vibration on this phone */
        }
        onClick();
      }}
      style={{ ["--key-edge" as string]: l.edge }}
      className={`key3d display flex h-[58px] select-none flex-col items-center justify-center rounded-2xl text-[26px] font-bold leading-none ${l.cls} ${className}`}
    >
      <span className="flex items-center gap-2">{children}</span>
      {sub && <span className="key-sub">{sub}</span>}
    </button>
  );
}

// ── Sheets ───────────────────────────────────────────────────────────────────

function OpenersSheet({ state, open, onConfirm }: { state: MatchState; open: boolean; onConfirm: (e: ScoringEvent) => void }) {
  const inn = currentInnings(state);
  const bat = state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB;
  const bowl = state.setup.teamA.id === inn.bowlingTeamId ? state.setup.teamA : state.setup.teamB;
  const [striker, setStriker] = useState<string | null>(null);
  const [non, setNon] = useState<string | null>(null);
  const [bowler, setBowler] = useState<string | null>(null);
  const single = !!state.setup.rules.singleBatter;

  useEffect(() => {
    setStriker(null);
    setNon(null);
    setBowler(null);
  }, [inn.number]);

  return (
    <BottomSheet open={open} dismissible={false} title={`Innings ${inn.number}: ${bat.name}`} subtitle={inn.target ? `Target ${inn.target}` : single ? "Choose the first batter and bowler" : "Choose openers and opening bowler"}>
      <p className="label mb-2">{single ? "First batter" : "Striker"}</p>
      <ChoiceGrid options={bat.players.map((p) => ({ value: p.id, label: p.name, disabled: p.id === non }))} value={striker} onChange={setStriker} />
      {!single && (
        <>
          <p className="label mb-2 mt-4">Non-striker</p>
          <ChoiceGrid options={bat.players.map((p) => ({ value: p.id, label: p.name, disabled: p.id === striker }))} value={non} onChange={setNon} />
        </>
      )}
      <p className="label mb-2 mt-4">Opening bowler ({bowl.name})</p>
      <ChoiceGrid options={bowl.players.map((p) => ({ value: p.id, label: p.name }))} value={bowler} onChange={setBowler} />
      <button
        className="btn-primary mt-5 w-full"
        disabled={!striker || (!single && !non) || !bowler}
        onClick={() => striker && (single || non) && bowler && onConfirm({ kind: "START_INNINGS", strikerId: striker, nonStrikerId: single ? null : non, bowlerId: bowler })}
      >
        Start innings
      </button>
    </BottomSheet>
  );
}

function BowlerSheet({ state, open, onPick, onUndo }: { state: MatchState; open: boolean; onPick: (id: string) => void; onUndo: () => void }) {
  const inn = currentInnings(state);
  const opts = bowlerOptions(state);
  const quota = bowlerQuota(state.setup.rules);
  return (
    <BottomSheet open={open} dismissible={false} title={`Over ${Math.floor(inn.legalBalls / state.setup.rules.ballsPerOver) + 1}`} subtitle={`Select the next bowler · max ${quota} over${quota === 1 ? "" : "s"} each`}>
      <div className="space-y-2">
        {opts.map((o) => {
          const fig = inn.bowlers[o.player.id];
          return (
            <button
              key={o.player.id}
              disabled={!o.eligible}
              onClick={() => onPick(o.player.id)}
              className="flex w-full items-center justify-between rounded-2xl border border-black/10 bg-black/[0.03] px-4 py-3 text-left active:bg-black/[0.03] disabled:opacity-35"
            >
              <span>
                <span className="block text-[15px] font-medium">{o.player.name}</span>
                <span className="block text-[11px] text-steel-500">{o.reason ?? (fig ? `${o.oversBowled} ov · ${fig.runs}-${fig.wickets}` : "Yet to bowl")}</span>
              </span>
              <span className="tabular text-[13px] text-steel-300">
                {o.oversBowled}/{quota}
              </span>
            </button>
          );
        })}
      </div>
      <button onClick={onUndo} className="btn-ghost mt-4 w-full text-[13px]">
        <Undo2 size={15} /> Undo last ball
      </button>
    </BottomSheet>
  );
}

function NewBatterSheet({ state, open, onPick }: { state: MatchState; open: boolean; onPick: (id: string) => void }) {
  const avail = availableBatters(state);
  return (
    <BottomSheet open={open} dismissible={false} title="Next batter" subtitle="Who walks in?">
      <ChoiceGrid options={avail.map((p) => ({ value: p.id, label: p.name }))} value={null} onChange={onPick} />
    </BottomSheet>
  );
}

function WicketSheet({ state, open, onClose, onConfirm }: { state: MatchState; open: boolean; onClose: () => void; onConfirm: (e: ScoringEvent) => void }) {
  const inn = currentInnings(state);
  const bowlTeam = state.setup.teamA.id === inn.bowlingTeamId ? state.setup.teamA : state.setup.teamB;
  const [type, setType] = useState<DismissalType | null>(null);
  const [outId, setOutId] = useState<string | null>(null);
  const [fielder, setFielder] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [runs, setRuns] = useState(0);

  useEffect(() => {
    if (open) {
      setType(null);
      setOutId(inn.strikerId);
      setFielder(null);
      setNext(null);
      setRuns(0);
    }
  }, [open, inn.strikerId]);

  const avail = availableBatters(state);
  const wicketsAfter = inn.wickets + (type === "RETIRED_HURT" ? 0 : 1);
  const maxW = Math.min(state.setup.rules.playersPerSide, (state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB).players.length) - (state.setup.rules.lastManStands || state.setup.rules.singleBatter ? 0 : 1);
  const inningsEnds = wicketsAfter >= maxW || avail.length === 0;
  const single = !!state.setup.rules.singleBatter;
  const needsFielder = type === "CAUGHT" || type === "RUN_OUT" || type === "STUMPED" || type === "WALL_CATCH";
  const disabledTypes: DismissalType[] = [];
  if (!state.setup.rules.local.netCatchOut) disabledTypes.push("NET_CATCH");
  if (inn.freeHitPending) disabledTypes.push("BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET", "NET_CATCH");

  const striker = inn.strikerId ? inn.batters[inn.strikerId] : null;
  const non = inn.nonStrikerId ? inn.batters[inn.nonStrikerId] : null;

  const ready = type && outId && (!needsFielder || fielder || type === "RUN_OUT") && (inningsEnds || next);

  return (
    <BottomSheet open={open} title="Wicket" subtitle={inn.freeHitPending ? "Free hit — only run out is possible" : "How was the batter dismissed?"} onClose={onClose}>
      <ChoiceGrid
        cols={2}
        options={(single ? GULLY_DISMISSALS : DISMISSALS).filter((d) => d.value !== "NET_CATCH" || state.setup.rules.local.netCatchOut).map((d) => ({ ...d, disabled: disabledTypes.includes(d.value) }))}
        value={type}
        onChange={(v) => {
          setType(v);
          if (v !== "RUN_OUT" && v !== "RETIRED_HURT") setOutId(inn.strikerId);
        }}
      />

      {(type === "RUN_OUT" || type === "RETIRED_HURT") && striker && non && (
        <>
          <p className="label mb-2 mt-4">Who is out?</p>
          <ChoiceGrid
            options={[
              { value: striker.id, label: striker.name, hint: "Striker" },
              { value: non.id, label: non.name, hint: "Non-striker" },
            ]}
            value={outId}
            onChange={setOutId}
          />
        </>
      )}

      {type === "RUN_OUT" && !single && (
        <>
          <p className="label mb-2 mt-4">Runs completed before the run out</p>
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((n) => (
              <button key={n} onClick={() => setRuns(n)} className={`rounded-2xl border py-3 text-[15px] font-bold ${runs === n ? "border-pitch bg-pitch/15" : "border-black/10 bg-black/[0.03]"}`}>
                {n}
              </button>
            ))}
          </div>
        </>
      )}

      {needsFielder && (
        <>
          <p className="label mb-2 mt-4">{type === "STUMPED" ? "Wicket-keeper" : "Fielder"}</p>
          <ChoiceGrid cols={3} options={bowlTeam.players.map((p) => ({ value: p.id, label: p.name }))} value={fielder} onChange={setFielder} />
        </>
      )}

      {!inningsEnds && (
        <>
          <p className="label mb-2 mt-4">Next batter</p>
          <ChoiceGrid options={avail.map((p) => ({ value: p.id, label: p.name }))} value={next} onChange={setNext} />
        </>
      )}
      {inningsEnds && type && <p className="mt-4 rounded-xl bg-black/[0.04] px-3 py-2 text-[13px] text-steel-300">This wicket ends the innings.</p>}

      <button
        className="mt-5 w-full rounded-2xl bg-gradient-to-b from-leather-soft to-leather px-5 py-3.5 text-[15px] font-semibold text-white disabled:opacity-40"
        disabled={!ready}
        onClick={() => {
          if (!type || !outId) return;
          onConfirm(Keypad.wicket(type, outId, inningsEnds ? null : next, fielder ?? undefined, type === "RUN_OUT" ? runs : 0));
        }}
      >
        Confirm wicket
      </button>
    </BottomSheet>
  );
}

function InningsBreakSheet({ state, open, onContinue, onUndo }: { state: MatchState; open: boolean; onContinue: () => void; onUndo: () => void }) {
  const first = state.innings[0];
  const team = state.setup.teamA.id === first.battingTeamId ? state.setup.teamA : state.setup.teamB;
  const chasing = state.setup.teamA.id === first.battingTeamId ? state.setup.teamB : state.setup.teamA;
  const bpo = state.setup.rules.ballsPerOver;
  const topBat = Object.values(first.batters).sort((a, b) => b.runs - a.runs)[0];
  const topBowl = Object.values(first.bowlers).sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  return (
    <BottomSheet open={open} dismissible={false} title="Innings break" subtitle={`${chasing.name} need ${first.runs + 1} to win`}>
      <div className="metal-card p-4">
        <span className="label">{team.name}</span>
        <div className="tabular mt-1 text-[40px] font-bold leading-none">
          {first.runs}/{first.wickets}
        </div>
        <div className="tabular mt-1 text-[13px] text-steel-300">
          {formatOvers(first.legalBalls, bpo)} overs · RR {(first.legalBalls ? first.runs / (first.legalBalls / bpo) : 0).toFixed(2)}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-black/[0.08] pt-3 text-[13px]">
          {topBat && <Stat label="Top bat" value={`${topBat.name.split(" ")[0]} ${topBat.runs}(${topBat.balls})`} />}
          {topBowl && <Stat label="Top bowl" value={`${topBowl.name.split(" ")[0]} ${topBowl.wickets}-${topBowl.runs}`} accent />}
        </div>
      </div>
      <button className="btn-primary mt-5 w-full" onClick={onContinue}>
        Start second innings
      </button>
      <p className="mt-3 flex gap-2 rounded-xl bg-[#E8F1FF] px-3.5 py-3 text-[13px] leading-snug text-link">
        <Smartphone size={17} className="mt-0.5 shrink-0" />
        <span>
          {chasing.name} want to score on their own phone? They open this match in Innings and tap <b>Score 2nd innings</b>. Otherwise keep scoring here.
        </span>
      </p>
      <button onClick={onUndo} className="btn-ghost mt-2 w-full text-[13px]">
        <Undo2 size={15} /> Undo last ball
      </button>
    </BottomSheet>
  );
}

function ResultSheet({ state, open, matchId, onUndo }: { state: MatchState; open: boolean; matchId: string; onUndo: () => void }) {
  if (!state.result) return null;
  const bpo = state.setup.rules.ballsPerOver;
  return (
    <BottomSheet open={open} dismissible={false} title="Match complete" subtitle={state.setup.title}>
      <div className="metal-card p-5 text-center">
        <span className="label">Result</span>
        <p className="mt-2 text-[20px] font-bold leading-snug text-pitch">{state.result.summary}</p>
        <div className="mt-4 space-y-1.5 text-[14px] tabular">
          {state.innings.map((i) => {
            const t = state.setup.teamA.id === i.battingTeamId ? state.setup.teamA : state.setup.teamB;
            return (
              <div key={i.number} className="flex justify-between">
                <span className="text-steel-300">{t.name}</span>
                <span className="font-semibold">
                  {i.runs}/{i.wickets} <span className="text-steel-500">({formatOvers(i.legalBalls, bpo)})</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link href={site(`/match/${matchId}`)} className="btn-ghost">
          Scorecard
        </Link>
        <Link href="/score" className="btn-primary">
          New match
        </Link>
      </div>
      <button onClick={onUndo} className="btn-ghost mt-2 w-full text-[13px]">
        <Undo2 size={15} /> Undo last ball
      </button>
    </BottomSheet>
  );
}

function SixOutSheet({ state, open, onClose, onConfirm }: { state: MatchState; open: boolean; onClose: () => void; onConfirm: (e: ScoringEvent) => void }) {
  const inn = currentInnings(state);
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => {
    if (open) setNext(null);
  }, [open]);
  const avail = availableBatters(state);
  const striker = inn.strikerId ? inn.batters[inn.strikerId] : null;
  const endsInnings = avail.length === 0;
  return (
    <BottomSheet open={open} title="Six — OUT" subtitle={striker ? `${striker.name} hit it out of the gully` : undefined} onClose={onClose}>
      {endsInnings ? (
        <p className="rounded-xl bg-black/[0.04] px-3 py-2 text-[13px] text-steel-300">That was the last batter — this ends the innings.</p>
      ) : (
        <>
          <p className="label mb-2">Next batter</p>
          <ChoiceGrid options={avail.map((p) => ({ value: p.id, label: p.name }))} value={next} onChange={setNext} />
        </>
      )}
      <button
        className="mt-5 w-full rounded-2xl bg-gradient-to-b from-leather-soft to-leather px-5 py-3.5 text-[15px] font-semibold text-white disabled:opacity-40"
        disabled={!inn.strikerId || (!endsInnings && !next)}
        onClick={() => inn.strikerId && onConfirm(Keypad.sixOut(inn.strikerId, endsInnings ? null : next))}
      >
        Confirm six-out
      </button>
    </BottomSheet>
  );
}

