import Link from "next/link";
import { BATTING_LABEL, BOWLING_LABEL, SPECIALITY_LABEL, type BattingStyle, type BowlingStyle, type Speciality } from "@/lib/player-labels";
import { displayPlayerId } from "@/lib/username";

export interface PlayerCardData {
  playerCode: string | null;
  name: string | null;
  photoUrl: string | null;
  image: string | null;
  city: string | null;
  playingRole: string | null;
  battingStyle: string | null;
  bowlingStyle: string | null;
  stats: {
    matches: number;
    innings: number;
    notOuts: number;
    runs: number;
    ballsFaced: number;
    highScore: number;
    ballsBowled: number;
    runsConceded: number;
    wickets: number;
    bestWickets: number;
    bestRuns: number;
  } | null;
  teams: number;
}

const f1 = (n: number) => (Number.isFinite(n) ? n.toFixed(n >= 100 ? 1 : 2) : "-");

/** Player card: role, batting hand, bowling style and the key career numbers (ICC formulas). */
export default function PlayerCard({ p, link = true }: { p: PlayerCardData; link?: boolean }) {
  const s = p.stats;
  const photo = p.photoUrl ?? p.image;
  const role = p.playingRole ? SPECIALITY_LABEL[p.playingRole as Speciality] : null;
  const bat = p.battingStyle ? BATTING_LABEL[p.battingStyle as BattingStyle] : null;
  const bowl = p.bowlingStyle && p.bowlingStyle !== "NONE" ? BOWLING_LABEL[p.bowlingStyle as BowlingStyle] : null;
  const outs = s ? s.innings - s.notOuts : 0;
  const cells: [string, string][] = s
    ? [
        ["Matches", String(s.matches)],
        ["Runs", String(s.runs)],
        ["Strike rate", s.ballsFaced ? f1((s.runs / s.ballsFaced) * 100) : "-"],
        ["Average", outs > 0 ? f1(s.runs / outs) : "-"],
        ["Wickets", String(s.wickets)],
        ["Economy", s.ballsBowled ? f1(s.runsConceded / (s.ballsBowled / 6)) : "-"],
        ["Best", s.bestWickets || s.bestRuns ? `${s.bestWickets}/${s.bestRuns}` : "-"],
        ["High score", String(s.highScore)],
      ]
    : [];
  const body = (
    <div className="overflow-hidden rounded-3xl bg-navy text-white shadow-lg shadow-black/10">
      <div className="flex items-center gap-3.5 p-4">
        {photo ? (
          <img src={photo} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-amberx/70" />
        ) : (
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/10 text-[24px] font-bold ring-2 ring-amberx/70">{(p.name ?? "P").slice(0, 1).toUpperCase()}</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-bold leading-tight">{p.name ?? "Player"}</p>
          <p className="truncate text-[13px] font-semibold text-amberx">{displayPlayerId(p.playerCode)}</p>
          <p className="truncate text-[12px] text-white/55">
            {p.city ?? ""}
            {p.city && p.teams ? " · " : ""}
            {p.teams ? `${p.teams} team${p.teams === 1 ? "" : "s"}` : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pb-3">
        <span className="rounded-full bg-amberx px-3 py-1 text-[12px] font-bold text-ink">{role ?? "Role not set"}</span>
        {bat && <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold">{bat}</span>}
        <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold">{bowl ?? "Doesn't bowl"}</span>
      </div>
      {s && s.matches > 0 ? (
        <div className="grid grid-cols-4 gap-px bg-white/10">
          {cells.map(([l, v]) => (
            <div key={l} className="bg-navy px-1 py-2.5 text-center">
              <p className="display text-[19px] font-bold leading-tight">{v}</p>
              <p className="text-[10.5px] text-white/55">{l}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="border-t border-white/10 px-4 py-3 text-[12px] text-white/55">No matches played yet.</p>
      )}
    </div>
  );
  return link && p.playerCode ? (
    <Link href={`/players/${p.playerCode}`} className="block active:opacity-90">
      {body}
    </Link>
  ) : (
    body
  );
}
