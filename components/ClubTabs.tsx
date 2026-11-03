"use client";

import { useEffect, useState, type ReactNode } from "react";

export interface ClubTab {
  id: string;
  label: string;
  icon: ReactNode;
  content: ReactNode;
}

/**
 * Club sections as same-screen tabs. With nothing picked the club home shows
 * (championship leaders, scheduled matches, counters); tapping the open tab again goes back home.
 */
export default function ClubTabs({ tabs, home }: { tabs: ClubTab[]; home: ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const h = location.hash.slice(1);
    if (h && tabs.some((t) => t.id === h)) setActive(h);
  }, [tabs]);
  const pick = (id: string) => {
    const next = active === id ? null : id;
    setActive(next);
    try {
      history.replaceState(null, "", next ? `#${next}` : location.pathname + location.search);
    } catch {}
  };
  const cur = tabs.find((t) => t.id === active) ?? null;
  return (
    <>
      <div className="navy-band px-2 pb-4">
        <nav aria-label="Club sections" className="no-scrollbar -mx-2 flex gap-1 overflow-x-auto px-2" role="tablist">
          {tabs.map((t) => {
            const on = t.id === cur?.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => pick(t.id)}
                className={`flex w-[62px] shrink-0 flex-col items-center gap-1.5 text-[10.5px] font-semibold leading-tight ${on ? "text-white" : "text-white/70"}`}
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-full transition ${on ? "bg-amberx text-ink" : "text-amberx ring-2 ring-inset ring-amberx/70"}`}>{t.icon}</span>
                <span className="w-full text-center">{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
      <div role="tabpanel" aria-label={cur?.label ?? "Club home"}>
        {cur ? cur.content : home}
      </div>
    </>
  );
}
