/** Instant placeholder shown the moment a tab is tapped, while fresh data loads. */
export default function PageSkeleton({ title, subtitle, cards = 3 }: { title: string; subtitle?: string; cards?: number }) {
  return (
    <div aria-busy="true" aria-label={`Loading ${title}`}>
      <header className="navy-band px-4 pb-4 pt-4">
        <h1 className="display text-[28px] font-bold leading-tight text-white">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[14px] text-white/60">{subtitle}</p>}
      </header>
      <div className="space-y-3 p-4">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="metal-card space-y-3 p-4">
            <div className="h-3 w-1/3 animate-pulse rounded bg-black/[0.07]" />
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 animate-pulse rounded-full bg-black/[0.07]" />
              <div className="h-4 flex-1 animate-pulse rounded bg-black/[0.07]" />
              <div className="h-4 w-14 animate-pulse rounded bg-black/[0.07]" />
            </div>
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 animate-pulse rounded-full bg-black/[0.07]" />
              <div className="h-4 flex-1 animate-pulse rounded bg-black/[0.07]" />
              <div className="h-4 w-14 animate-pulse rounded bg-black/[0.07]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
