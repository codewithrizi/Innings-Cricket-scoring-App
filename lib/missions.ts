import type { CareerNumbers } from "@/lib/badges";

/**
 * Missions: a ladder of targets per stat. Finishing one opens the next, and each step carries a tier
 * (Bronze → Silver → Gold → Diamond). Pure, so the profile and the notifier always agree.
 */
export type Tier = "Bronze" | "Silver" | "Gold" | "Diamond";

interface Ladder {
  stat: keyof CareerNumbers;
  icon: string;
  title: string;
  unit: string;
  steps: number[];
}

export const LADDERS: Ladder[] = [
  { stat: "runs", icon: "🏏", title: "Runs", unit: "runs", steps: [100, 200, 300, 500, 700, 1000, 1500, 2000, 3000, 5000] },
  { stat: "wickets", icon: "🎳", title: "Wickets", unit: "wickets", steps: [10, 20, 30, 50, 70, 100, 150, 200, 300] },
  { stat: "matches", icon: "🎽", title: "Matches", unit: "matches", steps: [5, 10, 25, 50, 75, 100, 150, 200] },
  { stat: "sixes", icon: "🚀", title: "Sixes", unit: "sixes", steps: [5, 10, 25, 50, 100, 200] },
  { stat: "catches", icon: "🧤", title: "Catches", unit: "catches", steps: [5, 10, 25, 50, 100] },
  { stat: "wins", icon: "🏆", title: "Wins", unit: "wins", steps: [5, 10, 25, 50, 100] },
];

/** Steps 1–2 Bronze, 3–4 Silver, 5–6 Gold, the rest Diamond. */
export function tierOf(stepIndex: number): Tier {
  if (stepIndex < 2) return "Bronze";
  if (stepIndex < 4) return "Silver";
  if (stepIndex < 6) return "Gold";
  return "Diamond";
}

export const TIER_STYLE: Record<Tier, { icon: string; bg: string; ring: string; text: string }> = {
  Bronze: { icon: "🥉", bg: "#F6E3D3", ring: "#C98B5A", text: "#7A4A22" },
  Silver: { icon: "🥈", bg: "#EEF1F4", ring: "#A7B1BC", text: "#46515C" },
  Gold: { icon: "🥇", bg: "#FFF3CF", ring: "#E2B33B", text: "#7A5A00" },
  Diamond: { icon: "💎", bg: "#E4F4FB", ring: "#5BB8DE", text: "#155A75" },
};

export interface DoneMission {
  id: string;
  stat: keyof CareerNumbers;
  icon: string;
  title: string;
  target: number;
  unit: string;
  tier: Tier;
}

export interface MissionLine {
  stat: keyof CareerNumbers;
  icon: string;
  title: string;
  unit: string;
  have: number;
  /** null once every step is done */
  next: { target: number; tier: Tier; step: number; of: number; progress: number; left: number } | null;
  done: DoneMission[];
}

const fmt = (n: number) => n.toLocaleString("en-US");

export function missionsFor(c: CareerNumbers): MissionLine[] {
  return LADDERS.map((l) => {
    const have = c[l.stat] ?? 0;
    const done: DoneMission[] = [];
    let next: MissionLine["next"] = null;
    l.steps.forEach((target, i) => {
      if (have >= target) done.push({ id: `${l.stat}-${target}`, stat: l.stat, icon: l.icon, title: `${fmt(target)} ${l.unit}`, target, unit: l.unit, tier: tierOf(i) });
      else if (!next) {
        const from = i === 0 ? 0 : l.steps[i - 1];
        next = { target, tier: tierOf(i), step: i + 1, of: l.steps.length, progress: Math.max(0, Math.min(1, (have - from) / (target - from))), left: target - have };
      }
    });
    return { stat: l.stat, icon: l.icon, title: l.title, unit: l.unit, have, next, done };
  });
}

/** Missions finished between two snapshots of the same player's career. */
export function newMissions(before: CareerNumbers, after: CareerNumbers): DoneMission[] {
  const had = new Set(missionsFor(before).flatMap((m) => m.done.map((d) => d.id)));
  return missionsFor(after).flatMap((m) => m.done.filter((d) => !had.has(d.id)));
}

/** The next target after a finished mission, for the notification text. */
export function nextAfter(d: DoneMission): number | null {
  const l = LADDERS.find((x) => x.stat === d.stat);
  const i = l ? l.steps.indexOf(d.target) : -1;
  return l && i >= 0 && i + 1 < l.steps.length ? l.steps[i + 1] : null;
}

export const fmtNum = fmt;
