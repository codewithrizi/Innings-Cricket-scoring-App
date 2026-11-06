"use client";

import type { MatchSetup, ScoringEvent } from "@/lib/scoring-engine";

export interface PolledMatch {
  setup: MatchSetup;
  events: ScoringEvent[];
  sentAt: number;
  tournament?: { id: string; title: string } | null;
}

/**
 * Reads a match from the server, downloading only what changed since the last read:
 * nothing when no ball was scored, only the new balls otherwise, the full match after an undo or edit.
 * The result is always the complete match, so every figure (target, RRR, NRR…) is worked out exactly as before.
 */
export function livePoller(matchId: string) {
  let cur: PolledMatch | null = null;
  let h: string | null = null;
  let sh: string | null = null;

  async function full(): Promise<PolledMatch | "missing" | null> {
    const r = await fetch(`/api/live/${encodeURIComponent(matchId)}`, { cache: "no-store" });
    if (r.status === 404) return "missing";
    if (!r.ok) return null;
    const d = (await r.json()) as PolledMatch & { h?: string | null; sh?: string | null };
    cur = { setup: d.setup, events: d.events, sentAt: d.sentAt, tournament: d.tournament ?? null };
    h = d.h ?? null;
    sh = d.sh ?? null;
    return cur;
  }

  /** The latest match, `null` when nothing changed (or offline), "missing" when it doesn't exist. */
  async function poll(): Promise<PolledMatch | "missing" | null> {
    if (!cur || !h || !sh) return full();
    const r = await fetch(`/api/live/${encodeURIComponent(matchId)}?have=${cur.events.length}&h=${h}&sh=${sh}`, { cache: "no-store" });
    if (r.status === 404) return "missing";
    if (!r.ok) return null;
    const d = (await r.json()) as { same?: boolean; delta?: boolean; from?: number; events?: ScoringEvent[]; sentAt?: number; h?: string } & Partial<PolledMatch> & { sh?: string };
    if (d.same) return null;
    if (d.delta && d.from === cur.events.length && Array.isArray(d.events)) {
      cur = { ...cur, events: [...cur.events, ...d.events], sentAt: d.sentAt ?? Date.now() };
      h = d.h ?? null;
      return cur;
    }
    if (d.setup && d.events) {
      cur = { setup: d.setup, events: d.events, sentAt: d.sentAt ?? Date.now(), tournament: d.tournament ?? cur.tournament ?? null };
      h = (d as { h?: string }).h ?? null;
      sh = d.sh ?? null;
      return cur;
    }
    return full();
  }

  return { poll };
}
