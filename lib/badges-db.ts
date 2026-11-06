import { prisma } from "@/lib/prisma";
import type { CareerNumbers } from "@/lib/badges";

/** Career numbers (player_stats + Player of the Match awards) for these users. */
export async function careerNumbers(userIds: string[]): Promise<Map<string, CareerNumbers>> {
  const out = new Map<string, CareerNumbers>();
  if (!userIds.length) return out;
  const [stats, potms] = await Promise.all([
    prisma.playerStat.findMany({ where: { userId: { in: userIds } } }),
    prisma.$queryRaw<{ uid: string; n: bigint }[]>`select potm->>'userId' as uid, count(*) as n from live_matches where potm->>'userId' = any(${userIds}) group by 1`,
  ]);
  const pm = new Map(potms.map((r) => [r.uid, Number(r.n)]));
  for (const id of userIds) {
    const s = stats.find((x) => x.userId === id);
    out.set(id, {
      matches: s?.matches ?? 0,
      runs: s?.runs ?? 0,
      fours: s?.fours ?? 0,
      sixes: s?.sixes ?? 0,
      highScore: s?.highScore ?? 0,
      fifties: s?.fifties ?? 0,
      hundreds: s?.hundreds ?? 0,
      wickets: s?.wickets ?? 0,
      bestWickets: s?.bestWickets ?? 0,
      maidens: s?.maidens ?? 0,
      catches: s?.catches ?? 0,
      stumpings: s?.stumpings ?? 0,
      runOuts: s?.runOuts ?? 0,
      wins: s?.wins ?? 0,
      potm: pm.get(id) ?? 0,
    });
  }
  return out;
}
