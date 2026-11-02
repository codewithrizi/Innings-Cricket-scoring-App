import { prisma } from "@/lib/prisma";
import { replay, type MatchSetup, type ScoringEvent } from "@/lib/scoring-engine";
import { applyResult } from "@/lib/team-ratings";
import { applyPlayerStats } from "@/lib/player-stats";

/**
 * Take a finished match's result back out of team ratings and player career stats
 * (before it is reset or re-scored). Safe to call when it was never rated.
 */
export async function unrateLiveMatch(liveId: string): Promise<void> {
  const live = await prisma.liveMatch.findUnique({ where: { id: liveId }, select: { setup: true, events: true, ratedAt: true, ratingDelta: true } });
  if (!live?.ratedAt) return;
  try {
    const state = replay(live.setup as unknown as MatchSetup, live.events as unknown as ScoringEvent[]);
    if (live.ratingDelta !== null && live.ratingDelta !== undefined) await applyResult(state, { delta: live.ratingDelta });
    await applyPlayerStats(state, -1);
  } catch {
    /* log could not be replayed: leave totals as they are */
  }
  await prisma.liveMatch.update({ where: { id: liveId }, data: { ratedAt: null, ratingDelta: null } });
}
