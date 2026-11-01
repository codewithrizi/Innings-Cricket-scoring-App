"use client";

import type { MatchSetup, ScoringEvent } from "./scoring-engine";

/** Offline-first persistence: every scored match lives in localStorage and syncs when online. */
export interface StoredMatch {
  setup: MatchSetup;
  events: ScoringEvent[];
  /** Secret proving this device is the scorer (sent with live sync). */
  scorerKey?: string;
  tournamentId?: string | null;
  fixtureId?: string | null;
  createdAt: number;
  updatedAt: number;
}

const KEY = (id: string) => `innings:match:${id}`;
const INDEX = "innings:matches";

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* quota / private mode */
  }
}

export function listMatchIds(): string[] {
  try {
    return JSON.parse(safeGet(INDEX) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function loadMatch(id: string): StoredMatch | null {
  const raw = safeGet(KEY(id));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredMatch;
  } catch {
    return null;
  }
}

export function saveMatch(m: StoredMatch): void {
  safeSet(KEY(m.setup.matchId), JSON.stringify({ ...m, updatedAt: Date.now() }));
  const ids = listMatchIds().filter((x) => x !== m.setup.matchId);
  ids.unshift(m.setup.matchId);
  safeSet(INDEX, JSON.stringify(ids.slice(0, 100)));
}

export function deleteMatch(id: string): void {
  try {
    localStorage.removeItem(KEY(id));
  } catch {
    /* ignore */
  }
  safeSet(INDEX, JSON.stringify(listMatchIds().filter((x) => x !== id)));
}

export function newId(prefix = "m"): string {
  const rnd = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().replace(/-/g, "").slice(0, 12) : Math.random().toString(36).slice(2, 14);
  return `${prefix}${rnd}`;
}

export function newScorerKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const HANDED_OVER_EVENT = "innings:handed-over";

/** Link another phone opens to take over scoring (the key travels in the #hash, never to the server log). */
export function handoverUrl(m: StoredMatch): string | null {
  if (!m.scorerKey || typeof window === "undefined") return null;
  return `${window.location.origin}/match/${encodeURIComponent(m.setup.matchId)}/takeover#k=${m.scorerKey}`;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pending: StoredMatch | null = null;

/**
 * Push the match to the public live feed (debounced). Fire-and-forget: scoring
 * never waits on the network, and the next change retries automatically.
 */
export function syncLive(m: StoredMatch, immediate = false): void {
  if (!m.scorerKey) return;
  pending = m;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(
    () => {
      const p = pending;
      pending = null;
      if (!p) return;
      void fetch(`/api/live/${encodeURIComponent(p.setup.matchId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setup: p.setup, events: p.events, scorerKey: p.scorerKey, tournamentId: p.tournamentId ?? null, fixtureId: p.fixtureId ?? null }),
        keepalive: true,
      })
        .then((res) => {
          // Another phone took over scoring: tell the score screen to lock.
          if (res.status === 403) window.dispatchEvent(new CustomEvent(HANDED_OVER_EVENT, { detail: p.setup.matchId }));
        })
        .catch(() => undefined);
    },
    immediate ? 0 : 1200,
  );
}
