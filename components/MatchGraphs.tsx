import type { MatchState } from "@/lib/scoring-engine";
import { BallDot } from "@/components/LiveScore";

interface OverPoint {
  over: number;
  runs: number;
  wickets: number;
  total: number;
}

function perOver(state: MatchState, idx: number): OverPoint[] {
  const inn = state.innings[idx];
  if (!inn) return [];
  const pts: OverPoint[] = [];
  let total = 0;
  for (const b of inn.balls) {
    const p = pts[b.overNumber] ?? (pts[b.overNumber] = { over: b.overNumber + 1, runs: 0, wickets: 0, total: 0 });
    p.runs += b.totalRuns;
    total += b.totalRuns;
    if (b.isWicket && b.dismissal?.type !== "RETIRED_HURT") p.wickets += 1;
    p.total = total;
  }
  return pts.filter(Boolean);
}

const COLORS = ["#1A6FE0", "#C81E3A"];

/** Manhattan (runs per over, wickets marked) and worm (cumulative) for both innings, plus the last over. */
export default function MatchGraphs({ state }: { state: MatchState }) {
  const overs = state.setup.rules.oversPerInnings;
  const data = [perOver(state, 0), perOver(state, 1)];
  const teams = [0, 1].map((i) => {
    const inn = state.innings[i];
    if (!inn) return null;
    return (state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB).shortName;
  });
  const maxRuns = Math.max(6, ...data.flat().map((p) => p.runs));
  const maxTotal = Math.max(10, ...data.flat().map((p) => p.total));
  const W = 340;
  const H = 150;
  const pad = { l: 26, r: 8, t: 10, b: 20 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const slot = iw / overs;
  const barW = Math.max(3, slot / 2 - 2);

  const inn = state.innings[state.currentInningsIndex];
  const lastOverNo = inn.balls.length ? inn.balls[inn.balls.length - 1].overNumber : -1;
  const lastOver = inn.balls.filter((b) => b.overNumber === lastOverNo);

  return (
    <div className="space-y-3">
      {lastOver.length > 0 && (
        <div className="metal-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-semibold text-ink">Over {lastOverNo + 1}</span>
            <span className="text-[13px] text-steel-500">{lastOver.reduce((a, b) => a + b.totalRuns, 0)} runs</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {lastOver.map((b) => (
              <BallDot key={b.sequence} b={b} />
            ))}
          </div>
        </div>
      )}

      <div className="metal-card p-4">
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-semibold text-ink">Runs per over</span>
          <Legend teams={teams} />
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Runs per over chart">
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={pad.l} x2={W - pad.r} y1={pad.t + ih * (1 - f)} y2={pad.t + ih * (1 - f)} stroke="#E5E7EB" />
              <text x={pad.l - 4} y={pad.t + ih * (1 - f) + 3} fontSize="9" textAnchor="end" fill="#6B7280">
                {Math.round(maxRuns * f)}
              </text>
            </g>
          ))}
          {data.map((pts, i) =>
            pts.map((p) => {
              const h = (p.runs / maxRuns) * ih;
              const x = pad.l + (p.over - 1) * slot + (i === 0 ? 1 : slot / 2);
              return (
                <g key={`${i}-${p.over}`}>
                  <rect x={x} y={pad.t + ih - h} width={barW} height={h} rx="1.5" fill={COLORS[i]} opacity={0.9} />
                  {Array.from({ length: p.wickets }).map((_, w) => (
                    <circle key={w} cx={x + barW / 2} cy={pad.t + ih - h - 5 - w * 8} r="3.2" fill="#F5B700" stroke="#fff" strokeWidth="1" />
                  ))}
                </g>
              );
            }),
          )}
          {Array.from({ length: overs }).map((_, o) =>
            overs <= 20 || (o + 1) % 5 === 0 ? (
              <text key={o} x={pad.l + o * slot + slot / 2} y={H - 6} fontSize="9" textAnchor="middle" fill="#6B7280">
                {o + 1}
              </text>
            ) : null,
          )}
        </svg>
      </div>

      <div className="metal-card p-4">
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-semibold text-ink">Worm</span>
          <Legend teams={teams} />
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Cumulative runs chart">
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={pad.l} x2={W - pad.r} y1={pad.t + ih * (1 - f)} y2={pad.t + ih * (1 - f)} stroke="#E5E7EB" />
              <text x={pad.l - 4} y={pad.t + ih * (1 - f) + 3} fontSize="9" textAnchor="end" fill="#6B7280">
                {Math.round(maxTotal * f)}
              </text>
            </g>
          ))}
          {data.map((pts, i) => {
            if (pts.length === 0) return null;
            const xy = [{ x: pad.l, y: pad.t + ih }, ...pts.map((p) => ({ x: pad.l + p.over * slot, y: pad.t + ih - (p.total / maxTotal) * ih }))];
            return (
              <g key={i}>
                <polyline points={xy.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={COLORS[i]} strokeWidth="2.5" strokeLinejoin="round" />
                {pts.map((p, k) =>
                  p.wickets > 0 ? <circle key={k} cx={xy[k + 1].x} cy={xy[k + 1].y} r="3.5" fill="#F5B700" stroke="#fff" strokeWidth="1" /> : null,
                )}
              </g>
            );
          })}
        </svg>
        <p className="mt-1 text-[11px] text-steel-500">Gold dots mark wickets.</p>
      </div>
    </div>
  );
}

function Legend({ teams }: { teams: (string | null)[] }) {
  return (
    <span className="flex gap-3 text-[12px] text-steel-500">
      {teams.map((t, i) =>
        t ? (
          <span key={i} className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[i] }} />
            {t}
          </span>
        ) : null,
      )}
    </span>
  );
}
