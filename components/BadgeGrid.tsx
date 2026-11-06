import { BADGE_COUNT, badgesFor, type CareerNumbers } from "@/lib/badges";

/** Earned badges first, then the closest ones still to unlock. */
export default function BadgeGrid({ c, own = false }: { c: CareerNumbers; own?: boolean }) {
  const all = badgesFor(c);
  const earned = all.filter((b) => b.earned);
  const next = all.filter((b) => !b.earned).sort((a, b) => b.progress - a.progress);
  return (
    <section id="badges" className="metal-card m-4 scroll-mt-20">
      <div className="flex items-center justify-between px-4 pt-3">
        <h2 className="text-[16px] font-bold text-ink">Badges</h2>
        <span className="text-[13px] font-semibold text-steel-500">
          {earned.length} / {BADGE_COUNT}
          {c.potm ? ` · ⭐ ${c.potm} POTM` : ""}
        </span>
      </div>
      {earned.length ? (
        <ul className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-4">
          {earned.map((b) => (
            <li key={b.id} className="flex flex-col items-center rounded-2xl bg-gradient-to-b from-[#FFF6D8] to-[#FBE7A8] px-2 py-3 text-center ring-1 ring-[#E9C766]">
              <span className="text-[28px] leading-none">{b.icon}</span>
              <span className="mt-1.5 text-[13px] font-bold leading-tight text-ink">{b.title}</span>
              <span className="mt-0.5 text-[11px] leading-tight text-[#7a5a00]">{b.desc}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pb-1 pt-2 text-[14px] text-steel-500">{own ? "Play your first scored match to earn your first badge." : "No badges yet."}</p>
      )}
      {next.length > 0 && (
        <details className="border-t border-black/[0.06] px-4 py-3">
          <summary className="cursor-pointer text-[14px] font-semibold text-link">Next to unlock</summary>
          <ul className="mt-2 space-y-2.5">
            {next.slice(0, 8).map((b) => (
              <li key={b.id} className="flex items-center gap-3">
                <span className="text-[22px] opacity-40 grayscale">{b.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-[13px]">
                    <span className="font-semibold text-ink">{b.title}</span>
                    <span className="text-steel-500 tabular">{b.have}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
                    <div className="h-full rounded-full bg-pitch" style={{ width: `${Math.round(b.progress * 100)}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
