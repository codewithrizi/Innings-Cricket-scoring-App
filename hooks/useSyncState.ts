"use client";

import { useEffect, useState } from "react";
import { SYNC_EVENT, syncState, type SyncState } from "@/lib/local-matches";

/** Upload status of one match on this phone, plus whether the phone is online. */
export function useSyncState(matchId: string): { sync: SyncState; online: boolean; stuck: boolean } {
  const [sync, setSync] = useState<SyncState>("synced");
  const [online, setOnline] = useState(true);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let pendingSince = 0;
    const read = () => {
      const st = syncState(matchId);
      setSync(st);
      setOnline(navigator.onLine !== false);
      if (st === "synced") pendingSince = 0;
      else if (!pendingSince) pendingSince = Date.now();
      // Normal uploads take a second; only call it out when balls have been waiting a while
      setStuck(!!pendingSince && Date.now() - pendingSince > 10_000);
    };
    read();
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail === matchId) read();
    };
    window.addEventListener(SYNC_EVENT, on);
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    const t = setInterval(read, 5000);
    return () => {
      window.removeEventListener(SYNC_EVENT, on);
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
      clearInterval(t);
    };
  }, [matchId]);
  return { sync, online, stuck };
}
