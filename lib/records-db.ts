import { prisma } from "@/lib/prisma";
import { personalRecords, type PersonalRecords } from "@/lib/records";

/** Records from this player's last 150 scored matches (linked to their account). */
export async function recordsFor(userId: string): Promise<PersonalRecords> {
  const ids = await prisma.$queryRaw<{ id: string }[]>`
    select id from live_matches
    where status <> 'RESET'
      and (setup->'teamA'->'players' @> ${JSON.stringify([{ userId }])}::jsonb or setup->'teamB'->'players' @> ${JSON.stringify([{ userId }])}::jsonb)
    order by "startedAt" desc limit 150`;
  if (!ids.length) return personalRecords(userId, []);
  const rows = await prisma.liveMatch.findMany({ where: { id: { in: ids.map((x) => x.id) } }, select: { id: true, setup: true, events: true, startedAt: true } });
  return personalRecords(userId, rows);
}
