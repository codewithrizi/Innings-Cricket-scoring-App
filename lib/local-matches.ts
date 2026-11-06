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

export const SYNC_EVENT = "innings:sync";
export type SyncState = "synced" | "pending" | "uploading";

/** Matches scored on this phone that the server doesn't have yet: id → updatedAt of the version waiting. */
const UNSYNCED = "innings:unsynced";

function unsynced(): Record<string, number> {
  try {
    return JSON.parse(safeGet(UNSYNCED) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

function setUnsynced(id: string, at: number | null) {
  const u = unsynced();
  if (at === null) delete u[id];
  else u[id] = at;
  safeSet(UNSYNCED, JSON.stringify(u));
}

const uploading = new Set<string>();

function announce(id: string) {
  try {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: id }));
  } catch {
    /* SSR */
  }
}

/** Is this match safely on the server, waiting to upload, or uploading right now? */
export function syncState(id: string): SyncState {
  if (uploading.has(id)) return "uploading";
  return unsynced()[id] ? "pending" : "synced";
}

export function hasUnsynced(): boolean {
  return Object.keys(unsynced()).length > 0;
}

/**
 * Upload one match now. Never throws. Returns true when the server has this exact version.
 * On no internet (or a server hiccup) the match stays in the queue and is retried automatically.
 */
async function push(m: StoredMatch): Promise<boolean> {
  const id = m.setup.matchId;
  const at = m.updatedAt;
  uploading.add(id);
  announce(id);
  try {
    const body = JSON.stringify({ setup: m.setup, events: m.events, scorerKey: m.scorerKey, tournamentId: m.tournamentId ?? null, fixtureId: m.fixtureId ?? null });
    const res = await fetch(`/api/live/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
      // keepalive lets the last ball upload even if the app is closed right away (browsers allow it up to 64 KB)
      keepalive: body.length < 60_000,
    });
    if (res.status === 403) {
      // Another phone took over scoring: tell the score screen to lock, stop retrying.
      setUnsynced(id, null);
      window.dispatchEvent(new CustomEvent(HANDED_OVER_EVENT, { detail: id }));
      return false;
    }
    if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429)) {
      // Saved (or the server will never accept this version, so retrying can't help)
      if ((unsynced()[id] ?? 0) <= at) setUnsynced(id, null);
      return res.ok;
    }
    return false; // 5xx: keep it queued
  } catch {
    return false; // offline: keep it queued
  } finally {
    uploading.delete(id);
    announce(id);
  }
}

let flushing: Promise<void> | null = null;

/** Upload every match still waiting on this phone (called when the internet comes back, on app resume and on a timer). */
export function flushUnsynced(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    for (const id of Object.keys(unsynced())) {
      const m = loadMatch(id);
      if (!m || !m.scorerKey) {
        setUnsynced(id, null);
        continue;
      }
      if (!(await push(m))) {
        if (typeof navigator !== "undefined" && navigator.onLine === false) break;
      }
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pending: StoredMatch | null = null;

/**
 * Push the match to the public live feed (debounced). Scoring never waits on the network:
 * the match is queued first, and stays queued until the server confirms it, so balls scored
 * without internet upload by themselves when the connection is back.
 */
export function syncLive(m: StoredMatch, immediate = false): void {
  if (!m.scorerKey) return;
  setUnsynced(m.setup.matchId, m.updatedAt || Date.now());
  announce(m.setup.matchId);
  pending = m;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(
    () => {
      const p = pending;
      pending = null;
      if (p) void push(p);
    },
    immediate ? 0 : 1200,
  );
}
