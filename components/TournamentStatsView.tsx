import Link from "next/link";
import { BarChart3, Info, Star } from "lucide-react";
import { FANTASY_RULES, type StatsRow, type TournamentStats } from "@/lib/tournament-stats";
import type { PlayerLinks } from "@/lib/tournament-stats-db";

function PlayerName({ row, links }: { row: { name: string; userId: string | null }; links: PlayerLinks }) {
  const code = row.userId ? links[row.userId]?.code : null;
  return code ? (
    <Link href={`/players/${code}`} className="truncate font-semibold text-link">
      {row.name}
    </Link>
  ) : (
    <span className="truncate font-semibold text-ink">{row.name}</span>
  );
}

function Avatar({ row, links, size = 34 }: { row: { name: string; userId: string | null }; links: PlayerLinks; size?: number }) {
  const photo = row.userId ? links[row.userId]?.photo : null;
  if (photo) return <img src={photo} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-navy text-[13px] font-bold text-white" style={{ width: size, height: size }}>
      {row.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Category({ title, note, rows, links }: { title: string; note?: string; rows: StatsRow[]; links: PlayerLinks }) {
  const [first, ...rest] = rows;
  return (
    <section id={title.toLowerCase().replace(/\s+/g, "-")} className="metal-card scroll-mt-4 overflow-hidden">
      <div className="flex items-baseline justify-between px-4 pt-3">
        <h3 className="text-[15px] font-bold text-ink">{title}</h3>
        {note && <span className="text-[11px] text-steel-500">{note}</span>}
      </div>
      {!first ? (
        <p className="px-4 pb-4 pt-2 text-[13px] text-steel-500">Nobody yet.</p>
      ) : (
        <>
          <div className="mx-3 mt-2 flex items-center gap-3 rounded-xl bg-navy px-3 py-3 text-white">
            <Avatar row={first} links={links} size={40} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-bold">{first.name}</div>
              <div className="truncate text-[11px] text-white/65">
                {first.team} · {first.detail}
              </div>
            </div>
            <span className="display text-[30px] font-bold leading-none text-amberx">{first.value}</span>
          </div>
          <ol className="px-4 pb-2 pt-1">
            {rest.slice(0, 4).map((r, i) => (
              <Row key={r.key} r={r} n={i + 2} links={links} />
            ))}
          </ol>
          {rest.length > 4 && (
            <details className="group border-t border-black/[0.06]">
              <summary className="cursor-pointer list-none px-4 py-2.5 text-center text-[13px] font-semibold text-link group-open:hidden">Show top {rows.length}</summary>
              <ol className="px-4 pb-2">
                {rest.slice(4).map((r, i) => (
                  <Row key={r.key} r={r} n={i + 6} links={links} />
                ))}
              </ol>
            </details>
          )}
        </>
      )}
    </section>
  );
}

function Row({ r, n, links }: { r: StatsRow; n: number; links: PlayerLinks }) {
  return (
    <li className="flex items-center gap-3 border-b border-black/[0.05] py-2 last:border-0">
      <span className="w-5 text-[12px] font-bold text-steel-500">{n}</span>
      <div className="min-w-0 flex-1">
        <div className="flex text-[14px]">
          <PlayerName row={r} links={links} />
        </div>
        <div className="truncate text-[11px] text-steel-500">
          {r.team} · {r.detail}
        </div>
      </div>
      <span className="tabular text-[17px] font-bold text-ink">{r.value}</span>
    </li>
  );
}

export default function TournamentStatsView({ stats, links }: { stats: TournamentStats; links: PlayerLinks }) {
  if (stats.matchesCounted === 0) {
    return (
      <div className="metal-card p-5 text-center">
        <BarChart3 className="mx-auto text-steel-500" />
        <p className="mt-2 font-semibold text-ink">No stats yet</p>
        <p className="mt-1 text-[13px] text-steel-500">Stats and fantasy points appear here as soon as the first match is scored.</p>
      </div>
    );
  }
  const groups = ["Batting", "Bowling", "Fielding"] as const;
  const top = stats.fantasy.slice(0, 20);
  return (
    <div className="space-y-5">
      <p className="text-[12px] text-steel-500">
        From {stats.matchesCounted} match{stats.matchesCounted === 1 ? "" : "es"} ({stats.completedMatches} finished). Updates after every ball. Super Overs are not counted.
      </p>

      <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" aria-label="Jump to a stat">
        {["Fantasy points", ...stats.categories.map((c) => c.title)].map((t) => (
          <a key={t} href={`#${t.toLowerCase().replace(/\s+/g, "-")}`} className="shrink-0 rounded-full border border-black/10 bg-white px-3 py-1.5 text-[12px] font-semibold text-ink">
            {t}
          </a>
        ))}
      </nav>

      {/* Fantasy */}
      <section id="fantasy-points" className="metal-card scroll-mt-4 overflow-hidden">
        <div className="flex items-center gap-2 bg-navy px-4 py-3 text-white">
          <Star size={17} className="text-amberx" />
          <h3 className="flex-1 text-[15px] font-bold">Fantasy points</h3>
          <span className="text-[11px] text-white/60">Finished matches</span>
        </div>
        {top.length === 0 ? (
          <p className="p-4 text-[13px] text-steel-500">Points are added when the first match finishes.</p>
        ) : (
          <>
          <ol>
            {top.slice(0, 10).map((p, i) => (
              <li key={p.key} className="border-b border-black/[0.05] last:border-0">
                <details>
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                    <span className={`w-5 text-[12px] font-bold ${i < 3 ? "text-amberx-soft" : "text-steel-500"}`}>{i + 1}</span>
                    <Avatar row={p} links={links} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="flex text-[14px]">
                        <PlayerName row={p} links={links} />
                      </div>
                      <div className="truncate text-[11px] text-steel-500">
                        {p.team} · {p.pointsByMatch.length} match{p.pointsByMatch.length === 1 ? "" : "es"} · avg {Math.round(p.points / p.pointsByMatch.length)}
                      </div>
                    </div>
                    <span className="tabular text-[18px] font-bold text-ink">{p.points}</span>
                  </summary>
                  <div className="bg-canvas px-4 pb-3 pt-1">
                    {p.pointsByMatch.map((m) => (
                      <div key={m.matchId} className="flex items-center justify-between gap-2 border-b border-black/[0.05] py-1.5 text-[12px] last:border-0">
                        <span className="truncate text-ink-2">{m.title}</span>
                        <span className="shrink-0 text-steel-500">
                          Bat {m.parts.batting} · Bowl {m.parts.bowling} · Field {m.parts.fielding} · Bonus {m.parts.bonus} · XI {m.parts.playing}
                        </span>
                        <b className="tabular w-9 shrink-0 text-right text-ink">{m.points}</b>
                      </div>
                    ))}
                  </div>
                </details>
              </li>
            ))}
          </ol>
          {top.length > 10 && (
            <details className="group border-t border-black/[0.06]">
              <summary className="cursor-pointer list-none px-4 py-2.5 text-center text-[13px] font-semibold text-link group-open:hidden">Show top {top.length}</summary>
              <ol>
                {top.slice(10).map((p, j) => { const i = j + 10; return (
                  <li key={p.key} className="border-b border-black/[0.05] last:border-0">
                <details>
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                    <span className={`w-5 text-[12px] font-bold ${i < 3 ? "text-amberx-soft" : "text-steel-500"}`}>{i + 1}</span>
                    <Avatar row={p} links={links} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="flex text-[14px]">
                        <PlayerName row={p} links={links} />
                      </div>
                      <div className="truncate text-[11px] text-steel-500">
                        {p.team} · {p.pointsByMatch.length} match{p.pointsByMatch.length === 1 ? "" : "es"} · avg {Math.round(p.points / p.pointsByMatch.length)}
                      </div>
                    </div>
                    <span className="tabular text-[18px] font-bold text-ink">{p.points}</span>
                  </summary>
                  <div className="bg-canvas px-4 pb-3 pt-1">
                    {p.pointsByMatch.map((m) => (
                      <div key={m.matchId} className="flex items-center justify-between gap-2 border-b border-black/[0.05] py-1.5 text-[12px] last:border-0">
                        <span className="truncate text-ink-2">{m.title}</span>
                        <span className="shrink-0 text-steel-500">
                          Bat {m.parts.batting} · Bowl {m.parts.bowling} · Field {m.parts.fielding} · Bonus {m.parts.bonus} · XI {m.parts.playing}
                        </span>
                        <b className="tabular w-9 shrink-0 text-right text-ink">{m.points}</b>
                      </div>
                    ))}
                  </div>
                </details>
                  </li>
                ); })}
              </ol>
            </details>
          )}
          </>
        )}
        <details className="border-t border-black/[0.06]">
          <summary className="flex cursor-pointer list-none items-center justify-center gap-1.5 px-4 py-2.5 text-[13px] font-semibold text-link">
            <Info size={14} /> How points are worked out
          </summary>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 pb-4 text-[12px]">
            {FANTASY_RULES.map((g) => (
              <div key={g.group}>
                <p className="mb-1 font-bold text-ink">{g.group}</p>
                {g.items.map(([k, v]) => (
                  <p key={k} className="flex justify-between gap-2 text-steel-700">
                    <span>{k}</span>
                    <b className="tabular text-ink">{v}</b>
                  </p>
                ))}
              </div>
            ))}
          </div>
        </details>
      </section>

      {groups.map((g) => {
        const cats = stats.categories.filter((c) => c.group === g);
        return (
          <div key={g} className="space-y-3">
            <h2 className="text-[13px] font-bold text-steel-500">{g}</h2>
            {cats.map((c) => (
              <Category key={c.id} title={c.title} note={c.note} rows={c.rows} links={links} />
            ))}
          </div>
        );
      })}

      <p className="text-center text-[11px] leading-relaxed text-steel-500">
        ICC scoring: balls faced include no-balls, not wides. Bowlers are charged wides and no-balls, not byes or leg-byes. Strike rate = runs ÷ balls × 100, economy = runs ÷ overs, average = runs ÷ times out.
      </p>
    </div>
  );
}
