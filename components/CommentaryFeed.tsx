"use client";

import { Fragment, useMemo, useState } from "react";
import { BallDot } from "@/components/LiveScore";
import { commentaryEntry, overHeading, type CommentaryLang, type CommentaryTone } from "@/lib/commentary";
import type { BallRecord, MatchState } from "@/lib/scoring-engine";

const TONE_BAR: Record<CommentaryTone, string> = {
  wicket: "border-l-leather bg-red-500/[0.05]",
  six: "border-l-[#7C3AED] bg-[#7C3AED]/[0.05]",
  four: "border-l-pitch bg-pitch/[0.06]",
  extra: "border-l-transparent",
  run: "border-l-transparent",
  dot: "border-l-transparent",
};

/**
 * Ball-by-ball commentary, newest first. Each over ends with a summary card
 * (score, run rate, batters at the crease, bowler figures).
 */
export default function CommentaryFeed({
  state,
  items,
  lang,
  compact = false,
}: {
  state: MatchState;
  items: { b: BallRecord; idx: number }[];
  lang: CommentaryLang;
  compact?: boolean;
}) {
  // Long matches: draw the latest 30 balls first, more on request (keeps the tab instant).
  const [limit, setLimit] = useState(30);
  const shown = items.slice(0, limit);
  const entries = useMemo(() => shown.map(({ b, idx }) => commentaryEntry(state, idx, b, lang)), [state, lang, shown.length, items]); // eslint-disable-line react-hooks/exhaustive-deps
  if (items.length === 0) return <p className="py-2 text-[14px] text-steel-500">No balls bowled yet.</p>;
  return (
    <>
    <ol className={compact ? "space-y-1.5" : "divide-y divide-black/[0.06]"}>
      {shown.map(({ b, idx }, i) => {
        const e = entries[i];
        const big = e.tone === "wicket" || e.tone === "four" || e.tone === "six";
        return (
          <Fragment key={`${idx}-${b.sequence}`}>
            {e.overEnd && (
              <li className={`rounded-xl bg-navy-2 px-3.5 py-2.5 text-white ${compact ? "" : "my-2"}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] font-semibold text-white/70">{overHeading(lang, e.overEnd.over)}</span>
                  <span className="font-display text-[18px] font-bold tabular">
                    {e.overEnd.team} {e.overEnd.score}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] tabular text-white/80">
                  <span>
                    {e.overEnd.overRuns} run{e.overEnd.overRuns === 1 ? "" : "s"}
                    {e.overEnd.overWickets ? `, ${e.overEnd.overWickets} wkt` : ""}
                  </span>
                  <span>CRR {e.overEnd.runRate}</span>
                  {e.overEnd.equation && <span className="text-[#FFD166]">{e.overEnd.equation}</span>}
                </div>
                <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-white/10 pt-1.5 text-[12px] tabular">
                  <span>{e.overEnd.batters.join("  |  ")}</span>
                  <span className="text-white/70">{e.overEnd.bowler}</span>
                </div>
                {e.overEnd.headline && <p className="mt-1 text-[12px] font-semibold text-[#7CF2C2]">{e.overEnd.headline}</p>}
              </li>
            )}
            <li className={`flex gap-3 border-l-[3px] ${TONE_BAR[e.tone]} ${compact ? "rounded-r-lg py-1.5 pl-2 pr-1" : "py-3 pl-2.5 pr-1"}`}>
              <div className="flex w-9 shrink-0 flex-col items-center gap-1">
                <span className="text-[11px] font-semibold tabular text-steel-500">
                  {b.overNumber}.{b.ballInOver}
                </span>
                <BallDot b={b} size="sm" />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`leading-snug ${compact ? "text-[13px]" : "text-[14px]"} ${big ? "font-semibold text-ink" : "text-ink-2"}`}>{e.text}</p>
                {e.highlights.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {e.highlights.map((h) => (
                      <span key={h} className="rounded-full bg-[#FFD166]/30 px-2 py-0.5 text-[11px] font-bold text-[#8A5A00]">
                        {h}
                      </span>
                    ))}
                  </div>
                )}
                {e.note && <p className="mt-0.5 text-[12px] tabular text-steel-500">{e.note}</p>}
              </div>
            </li>
          </Fragment>
        );
      })}
    </ol>
    {items.length > limit && (
      <button type="button" onClick={() => setLimit((n) => n + 60)} className="mt-2 w-full rounded-xl py-2.5 text-[14px] font-semibold text-link active:bg-black/[0.04]">
        Show earlier balls ({items.length - limit} more)
      </button>
    )}
    </>
  );
}
