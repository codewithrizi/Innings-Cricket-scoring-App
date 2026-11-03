"use client";

import { useEffect, useState, type ReactNode } from "react";

export interface ClubTab {
  id: string;
  label: string;
  icon: ReactNode;
  content: ReactNode;
}

/** Club sections as same-screen tabs: tap switches the content instantly (no page load, no scrolling). */
export default function ClubTabs({ tabs, initial }: { tabs: ClubTab[]; initial: string }) {
  const [active, setActive] = useState(initial);
  useEffect(() => {
    const h = location.hash.slice(1);
    if (h && tabs.some((t) => t.id === h)) setActive(h);
  }, [tabs]);
  const pick = (id: string) => {
    setActive(id);
    try {
      history.replaceState(null, "", `#${id}`);
    } catch {}
  };
  const cur = tabs.find((t) => t.id === active) ?? tabs[0];
  return (
    <>
      <div className="navy-band px-4 pb-4">
        <nav aria-label="Club sections" className="grid grid-cols-6 gap-1" role="tablist">
          {tabs.map((t) => {
            const on = t.id === cur.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => pick(t.id)}
                className={`flex flex-col items-center gap-1.5 text-[11px] font-semibold ${on ? "text-white" : "text-white/70"}`}
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-full transition ${on ? "bg-amberx text-ink" : "text-amberx ring-2 ring-inset ring-amberx/80"}`}>{t.icon}</span>
                {t.label}
              </button>
            );
          })}
        </nav>
      </div>
      <div role="tabpanel" aria-label={cur.label}>
        {cur.content}
      </div>
    </>
  );
}
