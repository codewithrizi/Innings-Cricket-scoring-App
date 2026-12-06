import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import NetInfo from "@react-native-community/netinfo";
import { api, ApiError } from "./api";
import type { MatchSetup, ScoringEvent } from "./shared/scoring-engine";

/**
 * Every match lives on the phone first (scoring never waits for the internet),
 * then uploads to the server for the live score. Same format as the website, same server route.
 */
export interface StoredMatch {
  setup: MatchSetup;
  events: ScoringEvent[];
  /** Secret proving this phone is the scorer */
  scorerKey: string;
  tournamentId?: string | null;
  fixtureId?: string | null;
  createdAt: number;
  updatedAt: number;
  /** Server has this exact version */
  synced?: boolean;
  /** Scoring moved to another phone: read-only here */
  handedOver?: boolean;
}

const KEY = (id: string) => `innings.match.${id}`;
const INDEX = "innings.matches";

export function newId(prefix = "m"): string {
  return `${prefix}${Crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export function newScorerKey(): string {
  return Array.from(Crypto.getRandomBytes(24), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function listMatches(): Promise<StoredMatch[]> {
  try {
    const ids = JSON.parse((await AsyncStorage.getItem(INDEX)) ?? "[]") as string[];
    const rows = await AsyncStorage.multiGet(ids.map(KEY));
    return rows.map(([, v]) => (v ? (JSON.parse(v) as StoredMatch) : null)).filter((m): m is StoredMatch => !!m);
  } catch {
    return [];
  }
}

export async function loadMatch(id: string): Promise<StoredMatch | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY(id));
    return raw ? (JSON.parse(raw) as StoredMatch) : null;
  } catch {
    return null;
  }
}

export async function saveMatch(m: StoredMatch): Promise<StoredMatch> {
  const next = { ...m, updatedAt: Date.now(), synced: false };
  await AsyncStorage.setItem(KEY(m.setup.matchId), JSON.stringify(next));
  const ids = JSON.parse((await AsyncStorage.getItem(INDEX)) ?? "[]") as string[];
  await AsyncStorage.setItem(INDEX, JSON.stringify([m.setup.matchId, ...ids.filter((x) => x !== m.setup.matchId)].slice(0, 200)));
  scheduleUpload(next);
  return next;
}

export async function deleteMatch(id: string): Promise<void> {
  await AsyncStorage.removeItem(KEY(id));
  const ids = JSON.parse((await AsyncStorage.getItem(INDEX)) ?? "[]") as string[];
  await AsyncStorage.setItem(INDEX, JSON.stringify(ids.filter((x) => x !== id)));
}

type Listener = (id: string) => void;
const listeners = new Set<Listener>();
export function onSyncChange(f: Listener): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
const announce = (id: string) => listeners.forEach((f) => f(id));

const uploading = new Set<string>();
export function isUploading(id: string): boolean {
  return uploading.has(id);
}

/** Upload one match. Never throws; returns true when the server has this version. */
async function push(m: StoredMatch): Promise<boolean> {
  const id = m.setup.matchId;
  if (m.handedOver) return false;
  uploading.add(id);
  announce(id);
  try {
    await api(`/api/live/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: { setup: m.setup, events: m.events, scorerKey: m.scorerKey, tournamentId: m.tournamentId ?? null, fixtureId: m.fixtureId ?? null },
      timeoutMs: 20000,
    });
    const latest = await loadMatch(id);
    if (latest && latest.updatedAt <= m.updatedAt) await AsyncStorage.setItem(KEY(id), JSON.stringify({ ...latest, synced: true }));
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) {
      const latest = await loadMatch(id);
      if (latest) await AsyncStorage.setItem(KEY(id), JSON.stringify({ ...latest, handedOver: true, synced: true }));
    } else if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) {
      // The server will never accept this version: stop retrying it
      const latest = await loadMatch(id);
      if (latest && latest.updatedAt <= m.updatedAt) await AsyncStorage.setItem(KEY(id), JSON.stringify({ ...latest, synced: true }));
    }
    return false;
  } finally {
    uploading.delete(id);
    announce(id);
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
let pending: StoredMatch | null = null;

function scheduleUpload(m: StoredMatch) {
  pending = m;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    const p = pending;
    pending = null;
    if (p) void push(p);
  }, 1200);
}

let flushing: Promise<void> | null = null;

/** Upload every match still waiting (on start, when internet comes back, and on a timer). */
export function flushUnsynced(): Promise<void> {
  flushing ??= (async () => {
    for (const m of await listMatches()) {
      if (m.synced || m.handedOver || m.events.length === 0) continue;
      if (!(await push(m))) {
        const net = await NetInfo.fetch();
        if (!net.isConnected) break;
      }
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

let started = false;
/** Keeps matches uploading in the background while the app is open. */
export function startSync(): void {
  if (started) return;
  started = true;
  void flushUnsynced();
  NetInfo.addEventListener((s) => {
    if (s.isConnected) void flushUnsynced();
  });
  setInterval(() => void flushUnsynced(), 60_000);
}

/**
 * Take over scoring of a match that's online (another phone, innings break, or your fixture).
 * The server checks who may; on success the match is saved on this phone and this phone becomes the scorer.
 */
export async function takeOver(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const existing = await loadMatch(id);
  const newKey = newScorerKey();
  try {
    const r = await api<{ setup: MatchSetup; events: ScoringEvent[]; tournamentId: string | null; fixtureId: string | null }>(`/api/live/${encodeURIComponent(id)}/takeover`, {
      body: { newKey, myKey: existing?.scorerKey ?? null },
    });
    const now = Date.now();
    const m: StoredMatch = { setup: r.setup, events: r.events, scorerKey: newKey, tournamentId: r.tournamentId, fixtureId: r.fixtureId, createdAt: existing?.createdAt ?? now, updatedAt: now, synced: true };
    await AsyncStorage.setItem(KEY(id), JSON.stringify(m));
    const ids = JSON.parse((await AsyncStorage.getItem(INDEX)) ?? "[]") as string[];
    await AsyncStorage.setItem(INDEX, JSON.stringify([id, ...ids.filter((x) => x !== id)].slice(0, 200)));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't take over scoring." };
  }
}
