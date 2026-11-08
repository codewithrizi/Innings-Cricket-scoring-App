import { prisma } from "@/lib/prisma";
import { replay, type MatchSetup, type ScoringEvent } from "@/lib/scoring-engine";
import { applyPlayerStats } from "@/lib/player-stats";
import { playerOfMatch } from "@/lib/awards";

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * A player who played before they had an account joins through their WhatsApp link:
 * every earlier scored match where this team had a player of that name (and nobody linked)
 * is linked to them, so their records, career stats, badges and missions fill in by themselves.
 * Returns how many matches were linked.
 */
export async function claimPastMatches(userId: string, teamName: string, playerName: string): Promise<number> {
  const team = key(teamName);
  const name = key(playerName);
  if (!team || !name) return 0;
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    select id from live_matches
    where status <> 'RESET'
      and (lower(trim(setup->'teamA'->>'name')) = ${team} or lower(trim(setup->'teamB'->>'name')) = ${team})
    order by "startedAt" desc limit 300`;
  if (!rows.length) return 0;
  const matches = await prisma.liveMatch.findMany({ where: { id: { in: rows.map((r) => r.id) } }, select: { id: true, status: true, setup: true, events: true, ratedAt: true } });
  let linked = 0;
  for (const m of matches) {
    const setup = structuredClone(m.setup) as unknown as MatchSetup;
    const side = [setup.teamA, setup.teamB].find((t) => key(t.name) === team);
    if (!side) continue;
    // Already linked in this match (under any name): leave it
    if ([...setup.teamA.players, ...setup.teamB.players].some((p) => p.userId === userId)) continue;
    const same = side.players.filter((p) => !p.userId && key(p.name) === name);
    if (same.length !== 1) continue; // none, or two players with that name: can't tell which
    same[0].userId = userId;
    let potm: unknown = undefined;
    if (m.status === "COMPLETED") {
      try {
        const award = playerOfMatch({ id: m.id, status: m.status, setup, events: m.events });
        potm = award ?? undefined;
      } catch {
        /* keep the old award */
      }
    }
    await prisma.liveMatch.update({ where: { id: m.id }, data: { setup: setup as unknown as object, ...(potm ? { potm: potm as object } : {}) } });
    // Career numbers already counted this match for others; add just this player now
    if (m.status === "COMPLETED" && m.ratedAt) {
      try {
        await applyPlayerStats(replay(setup, m.events as unknown as ScoringEvent[]), 1, { userId, trusted: true });
      } catch {
        /* a broken old match shouldn't stop the rest */
      }
    }
    linked++;
  }
  return linked;
}
