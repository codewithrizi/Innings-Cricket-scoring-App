"use client";

import { useEffect, useState } from "react";
import type { MatchSetup } from "@/lib/scoring-engine";
import type { TeamPrior } from "@/lib/win-predictor";

export interface TeamRecord extends TeamPrior {
  won: number;
  lost: number;
  tied: number;
  rrFor: number | null;
  rrAgainst: number | null;
}

/** Past performance of both teams (keyed by team id) — used for the pre-match prediction. */
export function useTeamRecords(setup: MatchSetup | null | undefined): Record<string, TeamRecord> | undefined {
  const [records, setRecords] = useState<Record<string, TeamRecord>>();
  const a = setup?.teamA;
  const b = setup?.teamB;
  useEffect(() => {
    if (!a || !b) return;
    let alive = true;
    fetch(`/api/ratings?teams=${encodeURIComponent(a.name)},${encodeURIComponent(b.name)}`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((byName: Record<string, TeamRecord>) => {
        if (!alive) return;
        const out: Record<string, TeamRecord> = {};
        if (byName[a.name]) out[a.id] = byName[a.name];
        if (byName[b.name]) out[b.id] = byName[b.name];
        setRecords(out);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [a?.id, a?.name, b?.id, b?.name]);
  return records;
}
