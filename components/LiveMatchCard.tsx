import Link from "next/link";
import BallIcon from "@/components/BallIcon";
import type { LiveSummary } from "@/lib/live-summary";
import type { BallKind } from "@/lib/scoring-engine";

export interface LiveCardData {
  id: string;
  title: string;
  ballType: string;
  status: string;
  summary: LiveSummary;
  updatedAt: string;
}

/** Feed card: teams, scores, situation line and a slim win-probability bar. */
export default function LiveMatchCard({ m }: { m: LiveCardData }) {
  const s = m.summary;
  const [a, b] = s.teams;
  const live = m.status !== "COMPLETED";
  const pa = s.winProb?.[a.id] ?? 50;
  const line = s.result ?? (s.need ? `${s.teams.find((t) => t.id === s.battingTeamId)?.short ?? ""} need ${s.need.runs} in ${s.need.balls} balls` : s.status === "INNINGS_BREAK" ? "Innings break" : s.crr !== null ? `CRR ${s.crr.toFixed(2)}` : "Match starting");
  return (
    <Link href={`/match/${m.id}`} className="metal-card block p-4 active:bg-canvas">
      <div className="flex items-center justify-between">
        <span className="flex min-w-0 items-center gap-2 text-[12px] text-steel-500">
          <BallIcon kind={(m.ballType as BallKind) ?? "TENNIS"} size={16} />
          <span className="truncate">{m.title}</span>
        </span>
        {live ? (
          <span className="flex shrink-0 items-center gap-1 rounded bg-leather px-1.5 py-0.5 text-[10px] font-bold text-white">
            <span className="h-1.5 w-1.5 animate-livepulse rounded-full bg-white" /> LIVE
          </span>
        ) : (
          <span className="shrink-0 text-[11px] font-semibold text-steel-500">Result</span>
        )}
      </div>
      <div className="mt-3 space-y-1.5">
        {[a, b].map((t) => (
          <div key={t.id} className="flex items-center justify-between">
            <span className={`flex items-center gap-2 text-[15px] ${s.battingTeamId === t.id ? "font-bold text-ink" : "font-medium text-ink-2"}`}>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy text-[10px] font-bold text-white">{t.short}</span>
              {t.name}
            </span>
            <span className="tabular text-[15px] font-bold text-ink">
              {t.runs !== null ? `${t.runs}-${t.wickets}` : "–"}
              {t.overs && <span className="ml-1 text-[12px] font-normal text-steel-500">({t.overs})</span>}
            </span>
          </div>
        ))}
      </div>
      <p className={`mt-2.5 text-[13px] font-semibold ${s.result ? "text-pitch" : "text-amberx-soft"}`}>{line}</p>
      {live && (
        <div className="mt-2 flex items-center gap-2 text-[11px] font-bold tabular">
          <span className="text-link">{a.short} {pa}%</span>
          <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.06]">
            <div className="bg-link" style={{ width: `${pa}%` }} />
            <div className="flex-1 bg-leather" />
          </div>
          <span className="text-leather">{100 - pa}% {b.short}</span>
        </div>
      )}
    </Link>
  );
}
