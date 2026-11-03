import Link from "next/link";
import type { StatsRow, TournamentStats } from "@/lib/tournament-stats";
import type { PlayerLinks } from "@/lib/tournament-stats-db";

/** Lower is better for these, so the bars are drawn inverted. */
const LOWER_BETTER = new Set(["econ", "economy"]);

function num(v: string): number {
  const n = parseFloat(v.replace(/[^\d.]/g, " ").trim().split(/\s+/)[0] ?? "0");
  return Number.isFinite(n) ? n : 0;
}

function Face({ row, links, size }: { row: StatsRow; links: PlayerLinks; size: number }) {
  const photo = row.userId ? links[row.userId]?.photo : null;
  return photo ? (
    <img src={photo} alt="" className="shrink-0 rounded-full object-cover ring-2 ring-white" style={{ width: size, height: size }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-navy font-bold text-white ring-2 ring-white" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {row.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Name({ row, links, className }: { row: StatsRow; links: PlayerLinks; className: string }) {
  const code = row.userId ? links[row.userId]?.code : null;
  return code ? (
    <Link href={`/players/${code}`} className={className}>
      {row.name}
    </Link>
  ) : (
    <span className={className}>{row.name}</span>
  );
}

function Card({ id, title, note, rows, links, tone }: { id: string; title: string; note?: string; rows: StatsRow[]; links: PlayerLinks; tone: "gold" | "orange" | "green" }) {
  const top3 = rows.slice(0, 3);
  const [first, ...rest] = top3;
  const vals = top3.map((r) => num(r.value));
  const max = Math.max(1, ...vals);
  const min = Math.min(...vals);
  const inv = LOWER_BETTER.has(id);
  const bar = tone === "orange" ? ["#D9731A", "#B0601A", "#7E4716"] : tone === "green" ? ["#8FE6C1", "#5CC99B", "#3AA67A"] : ["#E3B23C", "#B48E30", "#7E6524"];
  const chip = tone === "orange" ? "text-[#E08A3C] ring-[#E08A3C]/50" : tone === "green" ? "text-[#8FE6C1] ring-[#8FE6C1]/50" : "text-amberx-soft ring-amberx/50";
  return (
    <section id={id} className="w-[84%] max-w-[330px] shrink-0 snap-start overflow-hidden rounded-[26px] bg-navy p-4 text-white shadow-lg shadow-black/10">
      <div className="flex items-start justify-between gap-2">
        <span className={`rounded-full px-3 py-1 text-[13px] font-bold ring-1 ring-inset ${chip}`}>{title}</span>
        {note && <span className="pt-1 text-right text-[10px] text-white/45">{note}</span>}
      </div>
      {!first ? (
        <p className="py-10 text-center text-[13px] text-white/50">Nobody yet</p>
      ) : (
        <div className="mt-3 flex gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3">
              <Face row={first} links={links} size={54} />
              <div className="min-w-0">
                <p className="display text-[34px] font-bold leading-none">{first.value}</p>
                <Name row={first} links={links} className="block truncate text-[14px] font-semibold text-white/90" />
                <p className="truncate text-[11px] text-white/50">{first.team}</p>
              </div>
            </div>
            <ul className="mt-3 space-y-2 border-t border-white/10 pt-3">
              {rest.map((r) => (
                <li key={r.key} className="flex items-center gap-2">
                  <Face row={r} links={links} size={28} />
                  <Name row={r} links={links} className="min-w-0 flex-1 truncate text-[13px] text-white/85" />
                  <span className="tabular text-[14px] font-bold">{r.value}</span>
                </li>
              ))}
              {rest.length === 0 && <li className="text-[12px] text-white/40">Only one player so far</li>}
            </ul>
          </div>
          <div className="flex h-[118px] items-end gap-1 self-end" aria-hidden>
            {vals.map((v, i) => {
              const h = inv ? (min > 0 ? (min / Math.max(v, 0.01)) * 100 : 100) : (v / max) * 100;
              return <span key={i} className="w-3.5 rounded-t" style={{ height: `${Math.max(8, h)}%`, background: bar[i] }} />;
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/** Batting / bowling / fielding leaders as swipeable cards, each with a top-3 bar chart. */
export default function Leaderboard({ stats, links }: { stats: TournamentStats; links: PlayerLinks }) {
  const groups: { g: "Batting" | "Bowling" | "Fielding"; tone: "gold" | "orange" | "green" }[] = [
    { g: "Batting", tone: "gold" },
    { g: "Bowling", tone: "orange" },
    { g: "Fielding", tone: "green" },
  ];
  return (
    <div className="space-y-5">
      {groups.map(({ g, tone }) => {
        const cats = stats.categories.filter((c) => c.group === g);
        if (cats.length === 0) return null;
        return (
          <div key={g}>
            <h2 className="mb-2 px-4 text-[15px] font-bold text-ink">{g}</h2>
            <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 scroll-px-4">
              {cats.map((c) => (
                <Card key={c.id} id={c.id} title={c.title} note={c.note} rows={c.rows} links={links} tone={tone} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
