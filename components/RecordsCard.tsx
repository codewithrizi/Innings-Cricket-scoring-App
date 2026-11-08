import Link from "next/link";
import type { PersonalRecords } from "@/lib/records";

const when = (t: number) => new Date(t).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric" });

/** Best score, best bowling, fastest fifty… each linked to its match. */
export default function RecordsCard({ r }: { r: PersonalRecords }) {
  const items: { label: string; value: string; sub: string; href: string }[] = [];
  if (r.bestScore) items.push({ label: "Best score", value: `${r.bestScore.runs}${r.bestScore.notOut ? "*" : ""}`, sub: `${r.bestScore.balls} balls · vs ${r.bestScore.vs} · ${when(r.bestScore.at)}`, href: `/match/${r.bestScore.matchId}` });
  if (r.bestBowling) items.push({ label: "Best bowling", value: `${r.bestBowling.wickets}/${r.bestBowling.runs}`, sub: `${r.bestBowling.overs} ov · vs ${r.bestBowling.vs} · ${when(r.bestBowling.at)}`, href: `/match/${r.bestBowling.matchId}` });
  if (r.fastestFifty) items.push({ label: "Fastest fifty", value: `${r.fastestFifty.balls} balls`, sub: `vs ${r.fastestFifty.vs} · ${when(r.fastestFifty.at)}`, href: `/match/${r.fastestFifty.matchId}` });
  if (r.longestInnings) items.push({ label: "Longest innings", value: `${r.longestInnings.balls} balls`, sub: `${r.longestInnings.runs} runs · vs ${r.longestInnings.vs}`, href: `/match/${r.longestInnings.matchId}` });
  if (r.mostSixes) items.push({ label: "Most sixes in an innings", value: String(r.mostSixes.sixes), sub: `vs ${r.mostSixes.vs} · ${when(r.mostSixes.at)}`, href: `/match/${r.mostSixes.matchId}` });
  if (r.bestEconomy) items.push({ label: "Best economy (2+ overs)", value: r.bestEconomy.econ.toFixed(2), sub: `${r.bestEconomy.overs} ov · vs ${r.bestEconomy.vs}`, href: `/match/${r.bestEconomy.matchId}` });
  return (
    <section className="metal-card m-4">
      <h2 className="px-4 pt-3 text-[16px] font-bold text-ink">Personal records</h2>
      {r.matches > 0 && (
        <dl className="mx-4 mt-3 grid grid-cols-4 gap-2 rounded-xl bg-[#006A4E] p-3 text-center text-white">
          {[
            ["Matches", String(r.matches)],
            ["Runs", String(r.totals.runs)],
            ["Wickets", String(r.totals.wickets)],
            ["Average", r.totals.outs ? (r.totals.runs / r.totals.outs).toFixed(1) : r.totals.runs ? `${r.totals.runs}*` : "–"],
          ].map(([k, v]) => (
            <div key={k}>
              <dd className="text-[20px] font-extrabold leading-tight tabular">{v}</dd>
              <dt className="text-[11px] font-semibold text-white/75">{k}</dt>
            </div>
          ))}
        </dl>
      )}
      {r.matches > 0 && (
        <p className="px-4 pt-2 text-[12px] text-steel-500">
          {r.totals.balls} balls faced · {r.totals.fours} fours · {r.totals.sixes} sixes
          {r.totals.balls ? ` · strike rate ${((r.totals.runs * 100) / r.totals.balls).toFixed(1)}` : ""}
          {r.totals.ballsBowled ? ` · economy ${((r.totals.runsConceded * 6) / r.totals.ballsBowled).toFixed(2)}` : ""}
        </p>
      )}
      {items.length === 0 ? (
        <p className="px-4 pb-4 pt-1 text-[14px] text-steel-500">Records show here after matches scored on Innings.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 p-4">
          {items.map((it) => (
            <li key={it.label}>
              <Link href={it.href} className="block h-full rounded-xl bg-canvas p-3">
                <span className="block text-[12px] font-semibold text-steel-500">{it.label}</span>
                <span className="block text-[22px] font-extrabold leading-tight text-ink tabular">{it.value}</span>
                <span className="block text-[11px] leading-snug text-steel-500">{it.sub}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
