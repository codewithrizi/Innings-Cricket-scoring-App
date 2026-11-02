"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { DEFAULT_THEME, THEMES, THEME_KEY } from "@/lib/themes";

/** Choose the app's colours; saved on this phone. */
export default function ThemePicker() {
  const [current, setCurrent] = useState(DEFAULT_THEME);
  useEffect(() => {
    try {
      setCurrent(localStorage.getItem(THEME_KEY) || DEFAULT_THEME);
    } catch {
      /* ignore */
    }
  }, []);
  const pick = (id: string) => {
    setCurrent(id);
    const d = document.documentElement;
    if (id === DEFAULT_THEME) delete d.dataset.theme;
    else d.dataset.theme = id;
    const bar = THEMES.find((t) => t.id === id)?.bar;
    if (bar) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bar);
    try {
      localStorage.setItem(THEME_KEY, id);
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="App colours">
      {THEMES.map((t) => {
        const on = current === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => pick(t.id)}
            className={`relative overflow-hidden rounded-2xl border-2 bg-white text-left ${on ? "border-ink" : "border-transparent shadow-metal"}`}
          >
            <span className="flex h-14 items-end gap-1.5 px-3 pb-2" style={{ background: t.swatch[0] }}>
              <span className="h-5 w-5 rounded-full ring-2 ring-white/70" style={{ background: t.swatch[1] }} />
              <span className="h-2 w-10 rounded-full bg-white/60" />
            </span>
            <span className="flex items-center justify-between px-3 py-2.5 text-[13px] font-semibold text-ink">
              {t.name}
              {on && <Check size={16} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
