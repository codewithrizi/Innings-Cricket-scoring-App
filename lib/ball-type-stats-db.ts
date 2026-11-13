import { prisma } from "@/lib/prisma";
import { ballTypeStats, type BallTypeStats } from "@/lib/ball-type-stats";

/** Ball-type split from this player's last 300 scored matches (linked to their account). */
export async function ballTypeStatsFor(userId: string): Promise<BallTypeStats> {
  const ids = await prisma.$queryRaw<{ id: string }[]>`
    select id from live_matches
    where status <> 'RESET'
      and (setup->'teamA'->'players' @> ${JSON.stringify([{ userId }])}::jsonb or setup->'teamB'->'players' @> ${JSON.stringify([{ userId }])}::jsonb)
    order by "startedAt" desc limit 300`;
  const rows = ids.length ? await prisma.liveMatch.findMany({ where: { id: { in: ids.map((x) => x.id) } }, select: { id: true, setup: true, events: true } }) : [];
  return ballTypeStats(userId, rows);
}
