import BallIcon from "@/components/BallIcon";
import { BALL_KINDS, type BallTypeStats } from "@/lib/ball-type-stats";

const NAME = { TAPE: "Tape ball", TENNIS: "Tennis ball", HARD: "Hard ball", PUFF: "Puff ball" } as const;

/** Batting and bowling split by ball type. Only ball types the player has actually played are shown. */
export default function BallTypeCard({ s }: { s: BallTypeStats }) {
  const kinds = BALL_KINDS.filter((k) => s[k].matches > 0);
  if (kinds.length === 0) return null;
  return (
    <section className="metal-card m-4">
      <h2 className="px-4 pt-3 text-[16px] font-bold text-ink">By ball type</h2>
      <ul className="divide-y divide-black/[0.06]">
        {kinds.map((k) => {
          const l = s[k];
          const avg = l.outs ? (l.runs / l.outs).toFixed(1) : l.runs ? `${l.runs}*` : "–";
          const sr = l.balls ? ((l.runs * 100) / l.balls).toFixed(1) : "–";
          const econ = l.ballsBowled ? ((l.runsConceded * 6) / l.ballsBowled).toFixed(2) : "–";
          const best = l.bestWickets > 0 ? `${l.bestWickets}/${l.bestRuns}` : "–";
          return (
            <li key={k} className="px-4 py-3">
              <div className="flex items-center gap-2">
                <BallIcon kind={k} size={22} />
                <span className="text-[15px] font-bold text-ink">{NAME[k]}</span>
                <span className="ml-auto text-[12px] font-semibold text-steel-500">{l.matches} {l.matches === 1 ? "match" : "matches"}</span>
              </div>
              <dl className="mt-2 grid grid-cols-4 gap-2 text-center">
                {[
                  ["Runs", String(l.runs)],
                  ["Average", avg],
                  ["Strike rate", sr],
                  ["High score", l.innings ? `${l.highScore}${l.highNotOut ? "*" : ""}` : "–"],
                  ["4s / 6s", `${l.fours} / ${l.sixes}`],
                  ["Wickets", String(l.wickets)],
                  ["Economy", econ],
                  ["Best", best],
                ].map(([label, v]) => (
                  <div key={label} className="rounded-xl bg-canvas px-1 py-2">
                    <dd className="text-[16px] font-extrabold leading-tight text-ink tabular">{v}</dd>
                    <dt className="text-[10px] font-semibold text-steel-500">{label}</dt>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
