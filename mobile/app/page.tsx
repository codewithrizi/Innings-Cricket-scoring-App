"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Globe, Plus } from "lucide-react";
import { listMatchIds, loadMatch, type StoredMatch } from "@/lib/local-matches";
import { SERVER } from "../lib/server";

/** Home of the bundled app: start a match, carry on with one, and open everything else from the server. */
export default function Home() {
  const [matches, setMatches] = useState<StoredMatch[] | null>(null);
  useEffect(() => {
    setMatches(listMatchIds().map(loadMatch).filter((m): m is StoredMatch => !!m));
  }, []);

  return (
    <div className="pb-10">
      <header className="bg-navy px-5 pb-6 pt-[calc(var(--top-inset)+18px)] text-white">
        <h1 className="font-display text-3xl font-extrabold">Innings</h1>
        <p className="mt-1 text-sm text-white/70">Score a match, with or without internet.</p>
        <Link href="/score" className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-[15px] font-bold text-navy">
          <Plus size={18} /> Start a match
        </Link>
      </header>

      <section className="px-4 pt-5">
        <h2 className="mb-2 px-1 text-sm font-bold text-steel-500">Your matches</h2>
        {matches === null ? null : matches.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-steel-500">Matches you score on this phone show up here.</p>
        ) : (
          <ul className="space-y-2">
            {matches.slice(0, 30).map((m) => (
              <li key={m.setup.matchId}>
                <Link href={`/match/offline/score#${encodeURIComponent(m.setup.matchId)}`} className="flex items-center gap-3 rounded-2xl bg-white p-4">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[15px]">{m.setup.title}</b>
                    <span className="text-xs text-steel-500">{new Date(m.updatedAt).toLocaleString()}</span>
                  </span>
                  <ChevronRight size={18} className="text-steel-500" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="px-4 pt-6">
        <a href={SERVER + "/"} className="flex items-center gap-3 rounded-2xl bg-white p-4">
          <Globe size={20} className="text-navy" />
          <span className="flex-1">
            <b className="block text-[15px]">Tournaments, clubs and live scores</b>
            <span className="text-xs text-steel-500">Needs internet. Moving into the app next.</span>
          </span>
          <ChevronRight size={18} className="text-steel-500" />
        </a>
      </section>
    </div>
  );
}
