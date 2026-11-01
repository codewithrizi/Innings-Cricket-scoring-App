"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase, matchChannelName } from "@/lib/supabase";
import type { MatchSetup, ScoringEvent } from "@/lib/scoring-engine";

export interface MatchSnapshot {
  setup: MatchSetup;
  events: ScoringEvent[];
  sentAt: number;
}

/**
 * Supabase Realtime broadcast channel for zero-delay spectator streaming.
 *  - Scorer: `publish(snapshot)` on every change and answers "sync" requests.
 *  - Spectator: receives snapshots; asks for a sync on join.
 * Uses broadcast (WebSocket fan-out) — no table reads, so RLS stays locked.
 */
export function useMatchChannel(matchId: string, role: "scorer" | "spectator", getSnapshot?: () => MatchSnapshot | null) {
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [viewers, setViewers] = useState(0);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const getSnapRef = useRef(getSnapshot);
  getSnapRef.current = getSnapshot;

  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !matchId) return;
    const ch = sb.channel(matchChannelName(matchId), { config: { broadcast: { self: false, ack: false }, presence: { key: role + "-" + Math.random().toString(36).slice(2, 8) } } });
    channelRef.current = ch;

    ch.on("broadcast", { event: "snapshot" }, ({ payload }) => {
      if (role === "spectator") setSnapshot(payload as MatchSnapshot);
    });
    ch.on("broadcast", { event: "sync" }, () => {
      if (role === "scorer") {
        const s = getSnapRef.current?.();
        if (s) void ch.send({ type: "broadcast", event: "snapshot", payload: s });
      }
    });
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      setViewers(Object.keys(state).filter((k) => k.startsWith("spectator")).length);
    });

    ch.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        setConnected(true);
        await ch.track({ role, at: Date.now() });
        if (role === "spectator") void ch.send({ type: "broadcast", event: "sync", payload: {} });
      } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        setConnected(false);
      }
    });

    return () => {
      channelRef.current = null;
      void sb.removeChannel(ch);
    };
  }, [matchId, role]);

  const publish = (s: MatchSnapshot) => {
    const ch = channelRef.current;
    if (ch) void ch.send({ type: "broadcast", event: "snapshot", payload: s });
  };

  return { snapshot, publish, connected, viewers };
}
