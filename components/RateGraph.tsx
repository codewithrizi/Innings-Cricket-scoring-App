"use client";

import { useMemo, useRef, useState } from "react";
import { rateHistory } from "@/lib/rate-history";
import type { MatchSetup, ScoringEvent } from "@/lib/scoring-engine";

const COLORS = ["rgb(var(--c-link))", "#E2364F"];

/** Match rates through the match: favourite's rate after every ball. Drag across to see any moment. */
export default function RateGraph({ setup, events, finished }: { setup: MatchSetup; events: readonly ScoringEvent[]; finished: boolean }) {
  const pts = useMemo(() => rateHistory(setup, events), [setup, events]);
  const [sel, setSel] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  if (pts.length < 2) return null;

  const W = 340;
  const H = 170;
  const pad = { l: 28, r: 8, t: 12, b: 22 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const maxY = Math.max(110, ...pts.map((p) => p.rate));
  const x = (i: number) => pad.l + (iw * i) / (pts.length - 1);
  const y = (v: number) => pad.t + ih - (ih * v) / maxY;
  const colorOf = (favId: string) => COLORS[favId === setup.teamA.id ? 0 : 1];
  const breakAt = pts.findIndex((p) => p.innings === 1);
  const cur = pts[sel ?? pts.length - 1];

  const pick = (clientX: number) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    const fx = ((clientX - r.left) / r.width) * W;
    setSel(Math.max(0, Math.min(pts.length - 1, Math.round(((fx - pad.l) / iw) * (pts.length - 1)))));
  };

  const segs = pts.slice(1).map((p, k) => {
    const a = pts[k];
    return <line key={k} x1={x(a.i)} y1={y(a.rate)} x2={x(p.i)} y2={y(p.rate)} stroke={colorOf(p.favId)} strokeWidth={1.6} />;
  });
  const ticks = [0, Math.round(maxY / 4), Math.round(maxY / 2), Math.round((3 * maxY) / 4), maxY];

  return (
    <div className="metal-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[15px] font-semibold text-ink">Match rates</span>
        <span className="truncate text-[12px] text-steel-500 tabular">
          {cur.battingShort} {cur.score}
        </span>
        <span className="flex shrink-0 items-center gap-1 tabular">
          <span className="rounded-md px-2 py-1 text-[12px] font-bold text-white" style={{ background: colorOf(cur.favId) }}>
            {cur.favShort}
          </span>
          <span className="rounded-md border border-black/10 px-2 py-1 text-[13px] font-bold text-ink">{cur.rate}</span>
          <span className="rounded-md border border-black/10 px-2 py-1 text-[13px] font-bold text-ink">{cur.lay}</span>
        </span>
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 w-full touch-none select-none"
        role="img"
        aria-label="Match rates through the match"
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => e.buttons && pick(e.clientX)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-black/[0.06]" />
            <text x={pad.l - 5} y={y(t) + 3} fontSize="9" textAnchor="end" className="fill-steel-500">
              {t}
            </text>
          </g>
        ))}
        {breakAt > 0 && (
          <g>
            <line x1={x(breakAt - 0.5)} x2={x(breakAt - 0.5)} y1={pad.t} y2={pad.t + ih} stroke="currentColor" className="text-black/15" />
            <text x={x(breakAt - 0.5) + 3} y={pad.t + 8} fontSize="8.5" className="fill-steel-500">
              Inns over
            </text>
          </g>
        )}
        {segs}
        {pts.filter((p) => p.wicket).map((p) => (
          <circle key={`w${p.i}`} cx={x(p.i)} cy={y(p.rate)} r={3} fill={colorOf(p.favId)} stroke="white" strokeWidth={1} />
        ))}
        <line x1={x(cur.i)} x2={x(cur.i)} y1={pad.t} y2={pad.t + ih} stroke="#E0A526" strokeWidth={1} />
        <line x1={pad.l} x2={W - pad.r} y1={y(cur.rate)} y2={y(cur.rate)} stroke="#E0A526" strokeWidth={1} />
        <text x={pad.l} y={H - 6} fontSize="9" className="fill-steel-500">
          Start
        </text>
        <text x={W - pad.r} y={H - 6} fontSize="9" textAnchor="end" className="fill-steel-500">
          {finished ? "End" : "Now"}
        </text>
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-steel-500">
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[0] }} />
          {setup.teamA.shortName}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[1] }} />
          {setup.teamB.shortName}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-full border border-steel-500" /> Wicket
        </span>
        <span className="ml-auto">Drag to see any ball</span>
      </div>
    </div>
  );
}
