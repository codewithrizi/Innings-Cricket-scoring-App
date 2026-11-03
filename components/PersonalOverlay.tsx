"use client";

import { useEffect, useState } from "react";
import OverlayBoard from "@/components/OverlayBoard";

/** Fixed scoreboard link: follows the user's current match (checks every 10 seconds). */
export default function PersonalOverlay({ userKey, initial }: { userKey: string; initial: string | null }) {
  const [matchId, setMatchId] = useState<string | null>(initial);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const r = await fetch(`/api/overlay/u/${userKey}`, { cache: "no-store" });
        if (r.ok && alive) setMatchId(((await r.json()) as { matchId: string | null }).matchId);
      } catch {}
    };
    const t = setInterval(check, 10000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [userKey]);
  return matchId ? <OverlayBoard key={matchId} matchId={matchId} /> : null;
}
