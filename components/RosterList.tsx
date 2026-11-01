import { BOWLING_LABEL, BATTING_LABEL, SPECIALITY_LABEL, type BattingStyle, type BowlingStyle, type Speciality } from "@/components/RosterEditor";

export interface RosterPlayer {
  id: string;
  name: string;
  photoUrl: string | null;
  speciality: Speciality;
  battingStyle: BattingStyle;
  bowlingStyle: BowlingStyle;
  tag?: string | null;
}

export default function RosterList({ players }: { players: RosterPlayer[] }) {
  if (players.length === 0) return <p className="px-4 py-6 text-center text-[13px] text-steel-500">No players yet.</p>;
  return (
    <ul className="divide-y divide-black/[0.06]">
      {players.map((p) => (
        <li key={p.id} className="flex items-center gap-3 px-4 py-3">
          {p.photoUrl ? (
            <img src={p.photoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas text-[14px] font-bold text-steel-500">{p.name.slice(0, 1).toUpperCase()}</span>
          )}
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-ink">
              {p.name}
              {p.tag && <span className="ml-1.5 text-[11px] font-bold text-amberx-soft">{p.tag}</span>}
            </p>
            <p className="truncate text-[12px] text-steel-500">
              {SPECIALITY_LABEL[p.speciality]} · {BATTING_LABEL[p.battingStyle]}
              {p.bowlingStyle !== "NONE" ? ` · ${BOWLING_LABEL[p.bowlingStyle]}` : ""}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
