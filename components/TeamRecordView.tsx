import Link from "next/link";
import { Swords, Trophy } from "lucide-react";
import type { EventRow, TeamRecord } from "@/lib/team-record";

const TONE: Record<EventRow["result"], string> = {
  won: "bg-amberx text-ink",
  "runner-up": "bg-navy text-white",
  drawn: "bg-navy text-white",
  lost: "bg-leather text-white",
  out: "bg-canvas text-steel-700",
  finished: "bg-canvas text-steel-700",
  playing: "bg-pitch text-white",
};

function Events({ title, icon, rows }: { title: string; icon: React.ReactNode; rows: EventRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="metal-card m-4 overflow-hidden">
      <h2 className="flex items-center gap-2 px-4 pt-4 text-[16px] font-bold text-ink">
        {icon} {title}
      </h2>
      <ul className="mt-1 divide-y divide-black/[0.06]">
        {rows.map((e) => (
          <li key={e.id}>
            <Link href={`/leagues/${e.id}`} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-ink">{e.title}</span>
                <span className="text-[12px] text-steel-500">
                  {e.played} played · {e.won} won · {e.lost} lost
                </span>
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${TONE[e.result]}`}>{e.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Team record: matches, tournaments and series (each counted separately). */
export default function TeamRecordView({ r }: { r: TeamRecord }) {
  const m = r.matches;
  const cells: [string, string | number][] = [
    ["Matches", m.played],
    ["Won", m.won],
    ["Lost", m.lost],
    ["Win %", m.winPct === null ? "-" : m.winPct],
  ];
  return (
    <>
      <section className="m-4 overflow-hidden rounded-3xl bg-navy text-white shadow-lg shadow-black/10">
        <p className="px-4 pt-4 text-[16px] font-bold">Team record</p>
        <div className="mt-3 grid grid-cols-4 gap-px bg-white/10">
          {cells.map(([l, v]) => (
            <div key={l} className="bg-navy px-1 py-2.5 text-center">
              <p className="display text-[22px] font-bold leading-tight">{v}</p>
              <p className="text-[11px] text-white/55">{l}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-px bg-white/10">
          <div className="bg-navy p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-white/60">
              <Trophy size={14} className="text-amberx" /> Tournaments
            </p>
            <p className="display mt-1 text-[26px] font-bold leading-none">{r.tournaments.played}</p>
            <p className="mt-1 text-[12px] text-white/70">
              {r.tournaments.won} won · {r.tournaments.runnerUp} runner-up
            </p>
          </div>
          <div className="bg-navy p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-white/60">
              <Swords size={14} className="text-amberx" /> Series
            </p>
            <p className="display mt-1 text-[26px] font-bold leading-none">{r.series.played}</p>
            <p className="mt-1 text-[12px] text-white/70">
              {r.series.won} won · {r.series.lost} lost · {r.series.drawn} drawn
            </p>
          </div>
        </div>
        {(m.tied > 0 || m.noResult > 0) && (
          <p className="px-4 py-2 text-[11px] text-white/50">
            {m.tied} tied · {m.noResult} no result. Win % leaves out no results.
          </p>
        )}
      </section>
      {r.rivals && r.rivals.length > 0 && (
        <section className="metal-card m-4 overflow-hidden">
          <h2 className="flex items-center gap-2 px-4 pt-4 text-[16px] font-bold text-ink">
            <Swords size={17} className="text-amberx-soft" /> Rivalries
          </h2>
          <ul className="mt-1 divide-y divide-black/[0.06]">
            {r.rivals.map((x) => (
              <li key={x.vs} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">vs {x.vs}</span>
                <span className="text-[12px] text-steel-500">{x.played} played</span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-extrabold ${x.won > x.lost ? "bg-pitch text-white" : x.won < x.lost ? "bg-leather text-white" : "bg-canvas text-ink"}`}>
                  {x.won}–{x.lost}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {r.friendly && r.friendly.played > 0 && (
        <section className="metal-card m-4 overflow-hidden">
          <h2 className="px-4 pt-4 text-[16px] font-bold text-ink">Friendly matches</h2>
          <p className="px-4 text-[12px] text-steel-500">
            {r.friendly.played} played · {r.friendly.won} won · {r.friendly.lost} lost
          </p>
          <ul className="mt-2 divide-y divide-black/[0.06]">
            {r.friendly.recent.map((f) => (
              <li key={f.id}>
                <Link href={`/match/${f.id}`} className="flex items-center gap-3 px-4 py-3">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${f.result === "W" ? "bg-pitch text-white" : f.result === "L" ? "bg-leather text-white" : "bg-canvas text-steel-700"}`}>{f.result}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-ink">vs {f.vs}</span>
                    <span className="block truncate text-[12px] text-steel-500">{f.summary}</span>
                  </span>
                  <span className="shrink-0 text-[11px] text-steel-500">{new Date(f.at).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short" })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Events title="Tournaments" icon={<Trophy size={17} className="text-amberx-soft" />} rows={r.events.filter((e) => e.kind === "tournament")} />
      <Events title="Series" icon={<Swords size={17} className="text-amberx-soft" />} rows={r.events.filter((e) => e.kind === "series")} />
    </>
  );
}
