"use client";

import { useEffect, useRef } from "react";
import TeamLogo from "@/components/TeamLogo";
import { useMatchPrefs } from "@/components/MatchPrefsSheet";
import { RATES_ENABLED, oddsLine } from "@/lib/odds";
import BallIcon from "@/components/BallIcon";
import { economy, formatOvers, scoreboard, strikeRate, type BallKind, type BallRecord, type MatchState } from "@/lib/scoring-engine";
import { winProbability } from "@/lib/win-predictor";
import type { TeamRecord } from "@/hooks/useTeamRecords";

export function ballKindOf(state: MatchState): BallKind {
  return state.setup.ballType ?? (state.setup.rules.singleBatter ? "PUFF" : "TENNIS");
}

/** Big "last ball" glyph on the right of the score band. */
function LastBall({ b }: { b: BallRecord | undefined }) {
  if (!b) return <span className="display text-[64px] font-extrabold leading-none text-white/25">–</span>;
  const tone = b.isWicket ? "text-[#FF5A6E]" : b.batRuns === 6 && b.extra === "NONE" ? "text-[#FFD233]" : b.batRuns === 4 && b.extra === "NONE" ? "text-[#3EF09A]" : b.extra !== "NONE" ? "text-[#6FB6FF]" : "text-[#F5E06B]";
  const text = b.isWicket ? "W" : b.extra === "WIDE" ? "WD" : b.extra === "NO_BALL" ? "NB" : b.extra === "BYE" ? `${b.extraRuns}B` : b.extra === "LEG_BYE" ? `${b.extraRuns}LB` : String(b.batRuns);
  return (
    <span key={b.sequence} className={`display animate-pop text-[68px] font-extrabold leading-none ${tone}`}>
      {text}
    </span>
  );
}

export function BallDot({ b, size = "md" }: { b: BallRecord; size?: "sm" | "md" }) {
  const cls = b.isWicket
    ? "bg-leather text-white border-leather"
    : b.batRuns === 6 && b.extra === "NONE"
      ? "bg-[#7C3AED] text-white border-[#7C3AED]"
      : b.batRuns === 4 && b.extra === "NONE"
        ? "bg-pitch text-white border-pitch"
        : b.extra !== "NONE"
          ? "bg-white text-tape border-tape/40"
          : "bg-white text-ink border-black/15";
  const dim = size === "sm" ? "h-7 min-w-7 text-[11px]" : "h-9 min-w-9 text-[13px]";
  return <span className={`flex shrink-0 animate-pop items-center justify-center rounded-full border px-1 font-bold tabular ${dim} ${cls}`}>{b.label}</span>;
}

/** Navy score band: team, score, overs, last ball, rate strip, need banner and over timeline. */
export function ScoreBand({ state, children }: { state: MatchState; children?: React.ReactNode }) {
  const sb = scoreboard(state);
  const inn = state.innings[state.currentInningsIndex];
  const bpo = state.setup.rules.ballsPerOver;
  const kind = ballKindOf(state);
  const allBalls = state.innings.flatMap((i) => i.balls);
  const lastBall = inn.balls[inn.balls.length - 1] ?? (state.currentInningsIndex > 0 ? undefined : allBalls[allBalls.length - 1]);
  const currentOverNo = sb.thisOver[0]?.overNumber ?? Math.floor(inn.legalBalls / bpo);
  const prevOver = inn.balls.filter((b) => b.overNumber === currentOverNo - 1);
  const prevOverRuns = prevOver.reduce((a, b) => a + b.totalRuns, 0);
  const thisOverRuns = sb.thisOver.reduce((a, b) => a + b.totalRuns, 0);
  const slots = Math.max(0, bpo - sb.thisOver.filter((b) => b.isLegal).length);
  const first = state.innings[0];
  const firstTeam = state.setup.teamA.id === first.battingTeamId ? state.setup.teamA : state.setup.teamB;
  const timelineRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = timelineRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [inn.balls.length, state.currentInningsIndex]);

  return (
    <section data-ball={kind}>
      <div className="navy-band relative overflow-hidden px-4 pb-3 pt-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            {sb.battingTeam.logoUrl ? (
              <TeamLogo team={sb.battingTeam} size={56} className="ring-2 ring-accent/70" />
            ) : (
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-[13px] font-extrabold ring-2 ring-accent/70">{sb.battingTeam.shortName}</span>
            )}
            <BallIcon kind={kind} size={22} className="absolute -bottom-1 -right-1" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[15px] font-bold">{sb.battingTeam.shortName}</span>
              {sb.powerplay && <span className="rounded bg-leather px-1 text-[10px] font-bold">PP</span>}
              {sb.freeHit && <span className="animate-pulse rounded bg-amberx px-1 text-[10px] font-bold text-navy">FREE HIT</span>}
              {inn.isSuperOver && <span className="rounded bg-[#7C3AED] px-1 text-[10px] font-bold">SUPER OVER</span>}
            </div>
            <div className="flex items-baseline gap-2">
              <span key={`${sb.runs}-${sb.wickets}`} className="display animate-bump text-[44px] font-extrabold leading-none text-mint">
                {sb.runs}-{sb.wickets}
              </span>
              <span className="tabular text-[16px] text-white/70">{sb.overs}</span>
            </div>
          </div>
          <div className="h-12 w-px rotate-12 bg-white/15" />
          <div className="flex w-20 justify-center">
            <LastBall b={lastBall} />
          </div>
        </div>
        {children}
      </div>

      <div className="flex items-center justify-between bg-navy-2 px-4 py-2.5 text-[14px] text-white/80 tabular">
        <span className="flex gap-4">
          <span>CRR: {sb.crr.toFixed(2)}</span>
          {sb.required && <span>RRR: {sb.required.rrr.toFixed(2)}</span>}
        </span>
        <span>{sb.target !== null ? `${state.innings[state.currentInningsIndex]?.revisedTarget ? "Revised target" : "Target"} : ${sb.target}` : `Projected : ${sb.projected || "–"}`}</span>
      </div>

      {sb.required && state.phase !== "COMPLETED" && (
        <div className="bg-[#FFF4DC] px-4 py-2 text-center text-[15px] font-semibold text-amberx-soft">
          {sb.battingTeam.shortName} need {sb.required.runs} run{sb.required.runs === 1 ? "" : "s"} in {sb.required.balls} ball{sb.required.balls === 1 ? "" : "s"}
        </div>
      )}
      {!sb.required && state.currentInningsIndex === 0 && first.balls.length === 0 && (
        <div className="bg-[#FFF4DC] px-4 py-2 text-center text-[14px] font-semibold text-amberx-soft">
          {state.setup.toss.winnerTeamId === state.setup.teamA.id ? state.setup.teamA.name : state.setup.teamB.name} won the toss and chose to {state.setup.toss.decision === "BAT" ? "bat" : "bowl"}
        </div>
      )}
      {state.currentInningsIndex > 0 && !sb.required && state.phase === "COMPLETED" && (
        <div className="bg-[#FFF4DC] px-4 py-2 text-center text-[14px] font-semibold text-amberx-soft">
          {firstTeam.shortName} {first.runs}-{first.wickets} ({formatOvers(first.legalBalls, bpo)})
        </div>
      )}

      <div ref={timelineRef} className="no-scrollbar flex items-center gap-2 overflow-x-auto scroll-smooth border-b border-black/[0.06] bg-white px-4 py-2.5">
        {prevOver.length > 0 && (
          <>
            <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-steel-500">
              {prevOver.slice(-2).map((b) => (
                <BallDot key={b.sequence} b={b} size="sm" />
              ))}
              <span className="font-semibold text-ink">= {prevOverRuns}</span>
            </span>
            <span className="h-6 w-px shrink-0 bg-black/10" />
          </>
        )}
        <span className="shrink-0 text-[13px] font-semibold text-ink">Over {currentOverNo + 1}</span>
        {sb.thisOver.map((b) => (
          <BallDot key={b.sequence} b={b} />
        ))}
        {Array.from({ length: slots }).map((_, i) => (
          <span key={`e${i}`} className="h-9 w-9 shrink-0 rounded-full border border-dashed border-black/10" />
        ))}
        <span className="ml-auto shrink-0 pl-2 text-[13px] font-semibold text-ink">= {thisOverRuns}</span>
      </div>
    </section>
  );
}

/** Light batter + bowler tables with partnership and last wicket. */
export function ScoreTables({ state }: { state: MatchState }) {
  const sb = scoreboard(state);
  const inn = state.innings[state.currentInningsIndex];
  const bpo = state.setup.rules.ballsPerOver;
  const single = !!state.setup.rules.singleBatter;
  const lastFow = inn.fallOfWickets[inn.fallOfWickets.length - 1];
  const lastOut = lastFow ? inn.batters[lastFow.playerId] : null;
  const batters = single ? [sb.striker] : [sb.striker, sb.nonStriker];

  return (
    <div className="bg-white">
      <div className="grid grid-cols-[1fr_64px_36px_36px_52px] bg-canvas px-4 py-2 text-[12px] text-steel-500">
        <span>Batter</span>
        <span className="text-right">R (B)</span>
        <span className="text-right">4s</span>
        <span className="text-right">6s</span>
        <span className="text-right">SR</span>
      </div>
      {batters.map((b, i) =>
        b ? (
          <div key={b.id} className="grid grid-cols-[1fr_64px_36px_36px_52px] items-center border-b border-black/[0.05] px-4 py-3 text-[15px] tabular">
            <span className="flex min-w-0 items-center gap-1.5 truncate font-medium text-ink">
              <span className="truncate">{b.name}</span>
              {i === 0 && <span className="text-[14px] text-amberx" aria-label="on strike">🏏</span>}
            </span>
            <span className="text-right font-semibold text-ink">
              {b.runs} <span className="font-normal text-steel-500">({b.balls})</span>
            </span>
            <span className="text-right text-steel-500">{b.fours}</span>
            <span className="text-right text-steel-500">{b.sixes}</span>
            <span className="text-right text-steel-500">{strikeRate(b.runs, b.balls).toFixed(1)}</span>
          </div>
        ) : (
          <div key={i} className="border-b border-black/[0.05] px-4 py-3 text-[14px] text-steel-700">
            Waiting for batter
          </div>
        ),
      )}
      <div className="flex justify-between px-4 py-2.5 text-[13px]">
        <span className="font-medium text-link">
          P&apos;ship: {sb.partnership.runs} ({sb.partnership.balls})
        </span>
        {lastOut && lastFow && (
          <span className="text-steel-500">
            Last wkt: {lastOut.name.split(" ").slice(-1)[0]} {lastOut.runs} ({lastOut.balls})
          </span>
        )}
      </div>
      <div className="grid grid-cols-[1fr_52px_52px_52px] bg-canvas px-4 py-2 text-[12px] text-steel-500">
        <span>Bowler</span>
        <span className="text-right">W-R</span>
        <span className="text-right">Overs</span>
        <span className="text-right">Econ</span>
      </div>
      {sb.bowler ? (
        <div className="grid grid-cols-[1fr_52px_52px_52px] items-center border-b border-black/[0.05] px-4 py-3 text-[15px] tabular">
          <span className="truncate font-medium text-ink">{sb.bowler.name}</span>
          <span className="text-right font-semibold text-ink">
            {sb.bowler.wickets}-{sb.bowler.runs}
          </span>
          <span className="text-right text-steel-500">{formatOvers(sb.bowler.legalBalls, bpo)}</span>
          <span className="text-right text-steel-500">{economy(sb.bowler.runs, sb.bowler.legalBalls, bpo).toFixed(2)}</span>
        </div>
      ) : (
        <div className="border-b border-black/[0.05] px-4 py-3 text-[14px] text-steel-700">Selecting bowler</div>
      )}
    </div>
  );
}

/** "Who will win?" — track record before the first ball, live situation after it. */
export function WinMeter({ state, records }: { state: MatchState; records?: Record<string, TeamRecord> }) {
  const prefs = useMatchPrefs();
  const rate = RATES_ENABLED && prefs.winView === "number" ? oddsLine(state, records) : null;
  const wp = winProbability(state, records);
  const { teamA, teamB } = state.setup;
  const a = wp[teamA.id] ?? 50;
  const b = wp[teamB.id] ?? 50;
  const started = state.innings.some((i) => i.balls.length > 0);
  const rec = (id: string) => records?.[id];
  const line = (id: string, short: string) => {
    const r = rec(id);
    if (!r || r.played === 0) return `${short}: no matches yet`;
    return `${short}: ${r.played} played · ${r.won}W ${r.lost}L${r.tied ? ` ${r.tied}T` : ""}${r.rrFor ? ` · RR ${r.rrFor.toFixed(2)}` : ""}`;
  };
  return (
    <div className="bg-white px-4 py-4">
      <div className="flex items-center justify-between">
        <span className="text-[16px] font-semibold text-ink">Who will win?</span>
        <span className="text-[12px] text-steel-500">{state.result ? "Final" : started ? "Based on this match" : "Based on past matches"}</span>
      </div>
      {rate ? (
        <div className="mt-3 flex items-center gap-3">
          <span className="rounded-lg bg-amberx/15 px-3 py-1.5 text-[15px] font-bold text-ink">{rate.favouriteShort}</span>
          <span className="rounded-lg border border-black/10 px-3 py-1.5 text-[17px] font-extrabold text-ink tabular">{rate.back}</span>
          <span className="rounded-lg border border-black/10 px-3 py-1.5 text-[17px] font-extrabold text-ink tabular">{rate.lay}</span>
        </div>
      ) : (
      <>
      <div className="mt-3 flex justify-between text-[14px] font-bold tabular">
        <span className="text-link">
          {teamA.shortName} {a}%
        </span>
        <span className="text-leather">
          {b}% {teamB.shortName}
        </span>
      </div>
      <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-black/[0.06]">
        <div className="bg-link transition-all duration-700" style={{ width: `${a}%` }} />
        <div className="flex-1 bg-leather transition-all duration-700" />
      </div>
      </>
      )}
      {!started && (
        <div className="mt-2.5 space-y-0.5 text-[12px] text-steel-500">
          <p>{line(teamA.id, teamA.shortName)}</p>
          <p>{line(teamB.id, teamB.shortName)}</p>
        </div>
      )}
    </div>
  );
}
