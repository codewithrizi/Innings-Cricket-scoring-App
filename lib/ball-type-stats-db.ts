import { prisma } from "@/lib/prisma";
import { ballTypeStats, BALL_KINDS, type BallTypeStats } from "@/lib/ball-type-stats";

/**
 * Ball-type split from this player's last 300 scored matches (linked to their account).
 *
 * Totals in player_stats can be higher than what the stored matches replay to (e.g. a match
 * was corrected by hand or its record was removed). Any leftover is shown under the ball the
 * player used most, so "By ball type" always adds up to "My stats".
 */
export async function ballTypeStatsFor(userId: string): Promise<BallTypeStats> {
  const ids = await prisma.$queryRaw<{ id: string }[]>`
    select id from live_matches
    where status <> 'RESET'
      and (setup->'teamA'->'players' @> ${JSON.stringify([{ userId }])}::jsonb or setup->'teamB'->'players' @> ${JSON.stringify([{ userId }])}::jsonb)
    order by "startedAt" desc limit 300`;
  const rows = ids.length ? await prisma.liveMatch.findMany({ where: { id: { in: ids.map((x) => x.id) } }, select: { id: true, setup: true, events: true } }) : [];
  const out = ballTypeStats(userId, rows);

  const ps = await prisma.playerStat.findUnique({ where: { userId } });
  if (!ps) return out;

  // the ball type with the most matches gets the unrecorded remainder
  const main = BALL_KINDS.reduce((a, b) => (out[b].matches > out[a].matches ? b : a), BALL_KINDS[BALL_KINDS.length - 1]);
  const l = out[main];
  const sum = (k: "matches" | "innings" | "runs" | "balls" | "fours" | "sixes" | "wickets" | "ballsBowled" | "runsConceded") =>
    BALL_KINDS.reduce((s, b) => s + out[b][k], 0);
  const add = (k: keyof typeof l, total: number, have: number) => {
    const diff = total - have;
    if (diff > 0) (l[k] as number) += diff;
  };
  add("matches", ps.matches, sum("matches"));
  add("innings", ps.innings, sum("innings"));
  add("runs", ps.runs, sum("runs"));
  add("balls", ps.ballsFaced, sum("balls"));
  add("fours", ps.fours, sum("fours"));
  add("sixes", ps.sixes, sum("sixes"));
  add("wickets", ps.wickets, sum("wickets"));
  add("ballsBowled", ps.ballsBowled, sum("ballsBowled"));
  add("runsConceded", ps.runsConceded, sum("runsConceded"));
  if (ps.highScore > l.highScore) l.highScore = ps.highScore;
  if (ps.bestWickets > l.bestWickets || (ps.bestWickets === l.bestWickets && ps.bestWickets > 0 && ps.bestRuns < l.bestRuns)) {
    l.bestWickets = ps.bestWickets;
    l.bestRuns = ps.bestRuns;
  }
  return out;
}
