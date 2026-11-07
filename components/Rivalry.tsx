"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Swords } from "lucide-react";
import type { HeadToHead } from "@/lib/h2h";

/** "Street Strikers 6 – 3 The Gladiator": every time these two have met. */
export default function Rivalry({ a, b, aShort, bShort, exclude }: { a: string; b: string; aShort: string; bShort: string; exclude?: string }) {
  const [h, setH] = useState<HeadToHead | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(`/api/h2h?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setH(d))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [a, b]);
  if (!h || h.played === 0) return null;
  const lead = h.aWins === h.bWins ? "All square" : h.aWins > h.bWins ? `${aShort} lead` : `${bShort} lead`;
  const pa = h.aWins + h.bWins ? Math.round((h.aWins / (h.aWins + h.bWins)) * 100) : 50;
  return (
    <section className="bg-white px-4 py-3">
      <button type="button" onClick={() => setOpen(!open)} className="w-full text-left">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-steel-500">
            <Swords size={14} /> Head to head · {h.played} match{h.played === 1 ? "" : "es"}
          </span>
          <span className="text-[12px] font-semibold text-link">{lead}</span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <span className="w-12 truncate text-[14px] font-bold text-ink">{aShort}</span>
          <span className="display text-[24px] font-bold text-ink tabular">{h.aWins}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-leather/80">
            <div className="h-full rounded-full bg-pitch" style={{ width: `${pa}%` }} />
          </div>
          <span className="display text-[24px] font-bold text-ink tabular">{h.bWins}</span>
          <span className="w-12 truncate text-right text-[14px] font-bold text-ink">{bShort}</span>
        </div>
        {h.other > 0 && <p className="mt-1 text-center text-[11px] text-steel-500">{h.other} tied / no result</p>}
      </button>
      {open && (
        <ul className="mt-2 divide-y divide-black/[0.06]">
          {h.last
            .filter((m) => m.id !== exclude)
            .map((m) => (
              <li key={m.id}>
                <Link href={`/match/${m.id}`} className="flex items-center justify-between gap-2 py-2 text-[13px]">
                  <span className="truncate text-ink">{m.summary || "Result"}</span>
                  <span className="shrink-0 text-steel-500">{new Date(m.at).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short" })}</span>
                </Link>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
