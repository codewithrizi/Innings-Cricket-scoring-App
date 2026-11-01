"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowLeftRight, Eye, Languages, Radio, Share2, Sun, Undo2, Volume2, VolumeX } from "lucide-react";
import BottomSheet, { ChoiceGrid } from "@/components/BottomSheet";
import SafeAdSlot from "@/components/SafeAdSlot";
import BallIcon from "@/components/BallIcon";
import { useSpeech } from "@/hooks/useSpeech";
import { useMatchChannel } from "@/hooks/useMatchChannel";
import { calloutFor, commentaryFor, type CommentaryLang } from "@/lib/commentary";
import { loadMatch, saveMatch, type StoredMatch } from "@/lib/local-matches";
import { showBreakInterstitial } from "@/lib/ads";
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
          ? "bg-white/10 text-amberx-soft border-white/10"
          : "bg-white/[0.06] text-steel-100 border-white/10";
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
  const matchId = params.id;

  const [stored, setStored] = useState<StoredMatch | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<CommentaryLang>("en");
  const [highContrast, setHighContrast] = useState(false);
  const { speak, muted, toggleMute } = useSpeech();

  // Sheets
  const [wicketOpen, setWicketOpen] = useState(false);
  const [nbOpen, setNbOpen] = useState(false);
  const [wdOpen, setWdOpen] = useState(false);
  const [sixOutOpen, setSixOutOpen] = useState(false);
  const [byeOpen, setByeOpen] = useState<null | "BYE" | "LEG_BYE">(null);
  const [breakAck, setBreakAck] = useState(false);

  useEffect(() => {
    setStored(loadMatch(matchId));
    setLoaded(true);
    try {
      setLang((localStorage.getItem(LANG_KEY) as CommentaryLang) || "en");
    } catch {
      /* ignore */
    }
    setHighContrast(document.documentElement.dataset.contrast === "high");
  }, [matchId]);

  const { state, replayError } = useMemo((): { state: MatchState | null; replayError: string | null } => {
    if (!stored) return { state: null, replayError: null };
    try {
      return { state: replay(stored.setup, stored.events), replayError: null };
    } catch (e) {
      return { state: null, replayError: e instanceof Error ? e.message : String(e) };
    }
  }, [stored]);

  // Realtime spectator stream
  const storedRef = useRef(stored);
  storedRef.current = stored;
  const { publish, connected, viewers } = useMatchChannel(matchId, "scorer", () =>
    storedRef.current ? { setup: storedRef.current.setup, events: storedRef.current.events, sentAt: Date.now() } : null,
  );

  const commit = useCallback(
    (ev: ScoringEvent) => {
      if (!stored) return;
      const res = tryApply(stored.setup, stored.events, ev);
      if (!res.ok) {
        setError(res.error);
        if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.([30, 40, 30]);
        return;
      }
      setError(null);
      const next: StoredMatch = { ...stored, events: res.events, updatedAt: Date.now() };
      setStored(next);
      saveMatch(next);
      publish({ setup: next.setup, events: next.events, sentAt: Date.now() });
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(12);

      if (ev.kind === "DELIVERY") {
        const prevInningsIdx = replay(stored.setup, stored.events).currentInningsIndex;
        const inn = res.state.innings[prevInningsIdx];
        const ball = inn.balls[inn.balls.length - 1];
        if (ball) speak(calloutFor(ball));
        if (res.state.phase === "INNINGS_BREAK" && prevInningsIdx === 0) {
          setBreakAck(false);
          void showBreakInterstitial("INNINGS_BREAK");
        }
        if (res.state.phase === "COMPLETED") void showBreakInterstitial("MATCH_END");
      }
    },
    [stored, publish, speak],
  );

  const undo = useCallback(() => {
    if (!stored || stored.events.length === 0) return;
    const events = undoLastBall(stored.events);
    const next: StoredMatch = { ...stored, events, updatedAt: Date.now() };
    setStored(next);
    saveMatch(next);
    publish({ setup: next.setup, events: next.events, sentAt: Date.now() });
    setError(null);
    speak("Ball undone");
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.([10, 30, 10]);
  }, [stored, publish, speak]);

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

  const share = async () => {
    const url = `${window.location.origin}/match/${matchId}`;
    const text = `Watch ${stored?.setup.title ?? "the match"} live on Innings`;
    try {
      if (navigator.share) await navigator.share({ title: "Innings — Live", text, url });
      else {
        await navigator.clipboard.writeText(url);
        setError("Live link copied to clipboard");
      }
    } catch {
      /* user cancelled */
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
          <Link href={`/match/${matchId}`} className="btn-ghost">
            Watch live
          </Link>
        </div>
      </div>
    );
  }

  const sb = scoreboard(state);
  const inn = currentInnings(state);
  const inningsIdx = state.currentInningsIndex;
  const bpo = state.setup.rules.ballsPerOver;
  const lastBall = inn.balls[inn.balls.length - 1];
  const prevInnings = inningsIdx > 0 ? state.innings[0] : null;
  const commentaryInningsIdx = lastBall ? inningsIdx : prevInnings ? 0 : inningsIdx;
  const commentaryBall = lastBall ?? (prevInnings ? prevInnings.balls[prevInnings.balls.length - 1] : undefined);
  const latestCommentary = commentaryBall ? commentaryFor(state, commentaryInningsIdx, commentaryBall, lang) : "Ready to score. First ball coming up.";
  const canScore = state.phase === "IN_PLAY";
  const gully = !!state.setup.rules.singleBatter;
  const ballKind = state.setup.ballType ?? (gully ? "PUFF" : "TENNIS");

  return (
    <div className="flex min-h-[100dvh] flex-col px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-2" data-ball={ballKind}>
      {/* ── Top bar ───────────────────────────────────────────── */}
      <header className="flex items-center justify-between py-2">
        <Link href="/matches" aria-label="Back" className="rounded-full bg-white/5 p-2.5 active:bg-white/10">
          <ArrowLeft size={18} />
        </Link>
        <div className="flex min-w-0 flex-col items-center px-2">
          <span className="truncate text-[13px] font-semibold">{state.setup.title}</span>
          <span className="flex items-center gap-1.5 text-[11px] text-steel-500">
            {connected ? (
              <>
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-livepulse rounded-full bg-red-500" />
                  <span className="relative h-1.5 w-1.5 rounded-full bg-red-500" />
                </span>
                LIVE <Eye size={11} className="ml-1" /> {viewers}
              </>
            ) : (
              <>
                <Radio size={11} /> Offline-safe
              </>
            )}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={toggleLang} aria-label="Commentary language" className="rounded-full bg-white/5 px-2.5 py-2 text-[11px] font-bold active:bg-white/10">
            <span className="flex items-center gap-1">
              <Languages size={14} />
              {lang === "en" ? "EN" : "UR"}
            </span>
          </button>
          <button onClick={toggleContrast} aria-label="Sunlight contrast" aria-pressed={highContrast} className={`rounded-full p-2.5 ${highContrast ? "bg-amberx text-black" : "bg-white/5"}`}>
            <Sun size={16} />
          </button>
          <button onClick={toggleMute} aria-label={muted ? "Unmute callouts" : "Mute callouts"} aria-pressed={!muted} className="rounded-full bg-white/5 p-2.5 active:bg-white/10">
            {muted ? <VolumeX size={16} className="text-steel-500" /> : <Volume2 size={16} className="text-pitch" />}
          </button>
          <button onClick={share} aria-label="Share live link" className="rounded-full bg-white/5 p-2.5 active:bg-white/10">
            <Share2 size={16} />
          </button>
        </div>
      </header>

      {/* ── Broadcast HUD ─────────────────────────────────────── */}
      <section className="metal-card px-4 py-3.5" aria-live="polite">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-accent to-transparent" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-accent/15 blur-3xl" />
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BallIcon kind={ballKind} size={22} />
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] font-bold tracking-wider text-steel-100">{sb.battingTeam.shortName}</span>
              <span className="label">Innings {inn.number}</span>
              {gully && <span className="rounded-md bg-amberx/15 px-1.5 py-0.5 text-[10px] font-bold text-amberx">GULLY</span>}
              {sb.powerplay && <span className="rounded-md bg-amberx/15 px-1.5 py-0.5 text-[10px] font-bold text-amberx">PP</span>}
              {sb.freeHit && <span className="animate-pulse rounded-md bg-leather px-1.5 py-0.5 text-[10px] font-bold text-white">FREE HIT</span>}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span key={`${sb.runs}-${sb.wickets}`} className="display animate-bump text-[60px] font-extrabold leading-none">
                {sb.runs}
                <span className="text-steel-500">/</span>
                {sb.wickets}
              </span>
            </div>
            <span className="tabular text-[15px] text-steel-300">
              {sb.overs}
              <span className="text-steel-500">/{sb.maxOvers} ov</span>
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 text-right">
            <div>
              <span className="label !text-[10px]">CRR</span>
              <div className="display text-[24px] font-bold leading-none">{sb.crr.toFixed(2)}</div>
            </div>
            {sb.required ? (
              <div>
                <span className="label !text-[10px]">Need</span>
                <div className="tabular text-[15px] font-semibold text-amberx">
                  {sb.required.runs} off {sb.required.balls}
                </div>
                <div className="tabular text-[11px] text-steel-500">RRR {sb.required.rrr.toFixed(2)}</div>
              </div>
            ) : (
              <div>
                <span className="label !text-[10px]">Projected</span>
                <div className="display text-[24px] font-bold leading-none text-accent">{sb.projected || "—"}</div>
              </div>
            )}
          </div>
        </div>

        {/* Batters */}
        <div className="mt-3 space-y-1 border-t border-white/[0.06] pt-2.5">
          <div className="grid grid-cols-[1fr_repeat(5,34px)] text-[10px] font-semibold uppercase tracking-wider text-steel-500">
            <span>Batter</span>
            <span className="text-right">R</span>
            <span className="text-right">B</span>
            <span className="text-right">4s</span>
            <span className="text-right">6s</span>
            <span className="text-right">SR</span>
          </div>
          {(gully ? [sb.striker] : [sb.striker, sb.nonStriker]).map((b, i) =>
            b ? (
              <div key={b.id} className={`grid grid-cols-[1fr_repeat(5,34px)] items-center text-[14px] tabular ${i === 0 ? "text-white" : "text-steel-300"}`}>
                <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
                  {i === 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-accent shadow-[0_0_10px_rgb(var(--accent))]" />}
                  <span className="truncate">{b.name}</span>
                </span>
                <span className="text-right font-bold">{b.runs}</span>
                <span className="text-right">{b.balls}</span>
                <span className="text-right">{b.fours}</span>
                <span className="text-right">{b.sixes}</span>
                <span className="text-right text-[12px]">{strikeRate(b.runs, b.balls).toFixed(0)}</span>
              </div>
            ) : (
              <div key={i} className="text-[13px] text-steel-700">
                —
              </div>
            ),
          )}
        </div>

        {/* Bowler */}
        <div className="mt-2.5 border-t border-white/[0.06] pt-2.5">
          <div className="grid grid-cols-[1fr_repeat(5,34px)] text-[10px] font-semibold uppercase tracking-wider text-steel-500">
            <span>Bowler</span>
            <span className="text-right">O</span>
            <span className="text-right">M</span>
            <span className="text-right">R</span>
            <span className="text-right">W</span>
            <span className="text-right">Econ</span>
          </div>
          {sb.bowler ? (
            <div className="grid grid-cols-[1fr_repeat(5,34px)] items-center text-[14px] tabular">
              <span className="truncate font-medium">{sb.bowler.name}</span>
              <span className="text-right">{formatOvers(sb.bowler.legalBalls, bpo)}</span>
              <span className="text-right">{sb.bowler.maidens}</span>
              <span className="text-right">{sb.bowler.runs}</span>
              <span className="text-right font-bold text-pitch">{sb.bowler.wickets}</span>
              <span className="text-right text-[12px]">{economy(sb.bowler.runs, sb.bowler.legalBalls, bpo).toFixed(1)}</span>
            </div>
          ) : (
            <div className="text-[13px] text-steel-500">Select bowler</div>
          )}
        </div>

        {/* This over */}
        <div className="mt-2.5 flex items-center gap-2 border-t border-white/[0.06] pt-2.5">
          <span className="label shrink-0 !text-[10px]">This over</span>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {sb.thisOver.length === 0 ? <span className="text-[12px] text-steel-700">—</span> : sb.thisOver.map((b) => <BallChip key={b.sequence} b={b} />)}
          </div>
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-steel-500 tabular">
          <span>
            P'ship {sb.partnership.runs} ({sb.partnership.balls})
          </span>
          <span>Extras {sb.extrasTotal}</span>
          {sb.target !== null && <span>Target {sb.target}</span>}
        </div>
      </section>

      {/* ── Commentary ticker ─────────────────────────────────── */}
      <p className="mt-2.5 line-clamp-2 min-h-[36px] px-1 text-[13px] leading-snug text-steel-300" aria-live="polite">
        {latestCommentary}
      </p>

      {/* ── Ad safe zone (≥30px dead space each side) ─────────── */}
      <SafeAdSlot enabled={state.phase !== "COMPLETED"} />

      {error && (
        <div role="alert" className="-mt-5 mb-3 rounded-xl border border-amberx/30 bg-amberx/10 px-3 py-2 text-[13px] text-amberx-soft">
          {error}
        </div>
      )}

      {/* ── Keypad ────────────────────────────────────────────── */}
      <section className="mt-auto" aria-label="Scoring keypad">
        {gully ? (
          <div className="grid grid-cols-4 gap-2">
            <KeyBtn disabled={!canScore} onClick={() => commit(Keypad.runs(0))}>
              0
            </KeyBtn>
            <KeyBtn disabled={!canScore} onClick={() => commit(Keypad.runs(1))} title="Ball touched the bat">
              <span className="flex flex-col items-center leading-none">
                1<span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-steel-500">Touch</span>
              </span>
            </KeyBtn>
            <KeyBtn tone="four" disabled={!canScore} onClick={() => commit(Keypad.runs(4))}>
              4
            </KeyBtn>
            <KeyBtn tone="extra" disabled={!canScore} onClick={() => commit(Keypad.wide())}>
              WD
            </KeyBtn>
            <KeyBtn tone="wicket" className="col-span-2" disabled={!canScore} onClick={() => setSixOutOpen(true)} title="Six is out">
              <span className="flex items-baseline gap-2">
                6<span className="text-[13px] font-bold uppercase tracking-wider text-white/85">Out</span>
              </span>
            </KeyBtn>
            <KeyBtn tone="wicket" className="col-span-2" disabled={!canScore} onClick={() => setWicketOpen(true)}>
              Wicket
            </KeyBtn>
            <KeyBtn tone="undo" className="col-span-4" disabled={stored.events.length === 0} onClick={undo}>
              <Undo2 size={20} /> Undo ball
            </KeyBtn>
          </div>
        ) : (
        <>
        <div className="mb-2 grid grid-cols-3 gap-2">
          <button disabled={!canScore} onClick={() => commit({ kind: "SWAP_STRIKE" })} className="btn-ghost !py-2.5 text-[13px] disabled:opacity-40">
            <ArrowLeftRight size={15} /> Swap
          </button>
          <button disabled={!canScore} onClick={() => setByeOpen("BYE")} className="btn-ghost !py-2.5 text-[13px] disabled:opacity-40">
            Bye
          </button>
          <button disabled={!canScore} onClick={() => setByeOpen("LEG_BYE")} className="btn-ghost !py-2.5 text-[13px] disabled:opacity-40">
            Leg bye
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {([0, 1, 2, 3] as const).map((n) => (
            <KeyBtn key={n} disabled={!canScore} onClick={() => commit(Keypad.runs(n))}>
              {n}
            </KeyBtn>
          ))}
          <KeyBtn tone="four" disabled={!canScore} onClick={() => commit(Keypad.runs(4))}>
            4
          </KeyBtn>
          <KeyBtn tone="six" disabled={!canScore} onClick={() => commit(Keypad.runs(6))}>
            6
          </KeyBtn>
          <KeyBtn tone="extra" disabled={!canScore} onClick={() => commit(Keypad.wide())} onLongPress={() => setWdOpen(true)} title="Long-press to add runs taken on a wide">
            WD
          </KeyBtn>
          <KeyBtn tone="extra" disabled={!canScore} onClick={() => setNbOpen(true)}>
            NB
          </KeyBtn>
          <KeyBtn tone="wicket" className="col-span-2" disabled={!canScore} onClick={() => setWicketOpen(true)}>
            Wicket
          </KeyBtn>
          <KeyBtn tone="undo" className="col-span-2" disabled={stored.events.length === 0} onClick={undo}>
            <Undo2 size={20} /> Undo ball
          </KeyBtn>
        </div>
        </>
        )}
      </section>

      {/* ── Flow sheets ───────────────────────────────────────── */}
      <OpenersSheet state={state} open={state.phase === "AWAITING_OPENERS" || (state.phase === "INNINGS_BREAK" && breakAck)} onConfirm={(e) => commit(e)} />
      <InningsBreakSheet state={state} open={state.phase === "INNINGS_BREAK" && !breakAck} onContinue={() => setBreakAck(true)} onUndo={undo} />
      <BowlerSheet state={state} open={state.phase === "AWAITING_BOWLER"} onPick={(id) => commit({ kind: "SET_BOWLER", bowlerId: id })} onUndo={undo} />
      <NewBatterSheet state={state} open={state.phase === "AWAITING_BATTER"} onPick={(id) => commit({ kind: "REPLACE_BATTER", outgoingId: "", incomingId: id })} />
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
      <BottomSheet open={nbOpen} title="No ball" subtitle="Runs off the bat (no-ball penalty is added automatically)" onClose={() => setNbOpen(false)}>
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2, 3, 4, 6].map((n) => (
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
        <div className="grid grid-cols-5 gap-2">
          {[0, 1, 2, 3, 4].map((n) => (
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
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((n) => (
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
      <ResultSheet state={state} open={state.phase === "COMPLETED"} matchId={matchId} onUndo={undo} />
    </div>
  );
}

// ── Keypad button ────────────────────────────────────────────────────────────

function KeyBtn({
  children,
  onClick,
  onLongPress,
  disabled,
  tone,
  className = "",
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  tone?: "four" | "six" | "extra" | "wicket" | "undo";
  className?: string;
  title?: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longFired = useRef(false);
  const toneCls =
    tone === "four"
      ? "bg-gradient-to-b from-pitch-glow/35 to-pitch/10 text-pitch-glow border-pitch/50"
      : tone === "six"
        ? "bg-gradient-to-b from-amberx/40 to-amberx/10 text-amberx-soft border-amberx/50"
        : tone === "extra"
          ? "bg-gradient-to-b from-tape/20 to-tape/5 text-tape-soft border-tape/30"
          : tone === "wicket"
            ? "bg-gradient-to-b from-leather-soft to-leather text-white border-leather-soft/60"
            : tone === "undo"
              ? "bg-white/[0.04] text-steel-300 border-white/10"
              : "bg-gradient-to-b from-[#26306a] to-[#18204c] text-white border-white/10";

  const start = () => {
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
        onClick();
      }}
      className={`display flex h-[56px] select-none items-center justify-center gap-2 rounded-2xl border text-[28px] font-bold shadow-key transition active:translate-y-[1px] active:brightness-125 disabled:opacity-30 ${toneCls} ${className}`}
    >
      {children}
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
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left active:bg-white/[0.07] disabled:opacity-35"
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
              <button key={n} onClick={() => setRuns(n)} className={`rounded-2xl border py-3 text-[15px] font-bold ${runs === n ? "border-pitch bg-pitch/15" : "border-white/10 bg-white/[0.03]"}`}>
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
      {inningsEnds && type && <p className="mt-4 rounded-xl bg-white/5 px-3 py-2 text-[13px] text-steel-300">This wicket ends the innings.</p>}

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
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-3 text-[13px]">
          {topBat && <Stat label="Top bat" value={`${topBat.name.split(" ")[0]} ${topBat.runs}(${topBat.balls})`} />}
          {topBowl && <Stat label="Top bowl" value={`${topBowl.name.split(" ")[0]} ${topBowl.wickets}-${topBowl.runs}`} accent />}
        </div>
      </div>
      <button className="btn-primary mt-5 w-full" onClick={onContinue}>
        Start second innings
      </button>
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
        <Link href={`/match/${matchId}`} className="btn-ghost">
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
        <p className="rounded-xl bg-white/5 px-3 py-2 text-[13px] text-steel-300">That was the last batter — this ends the innings.</p>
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
