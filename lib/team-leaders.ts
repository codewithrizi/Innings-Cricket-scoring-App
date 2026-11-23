import { prisma } from "@/lib/prisma";

/**
 * A tournament team is led by its captain and, alongside them, its vice-captain.
 * The vice-captain can do what the captain does with the squad: build and submit the
 * team, add players, open/close the join link, hand out scoring access and score the
 * team's matches. Only the captain (or the tournament admin) picks the vice-captain,
 * and only the captain can withdraw the entry.
 */

/** True when `userId` is the active vice-captain of tournament team `teamId`. */
export async function isViceCaptain(userId: string | null | undefined, teamId: string): Promise<boolean> {
  if (!userId) return false;
  const row = await prisma.teamSquadMember.findFirst({ where: { teamId, userId, role: "VICE_CAPTAIN", isActive: true }, select: { id: true } });
  return !!row;
}

/** Captain or vice-captain of this tournament team. */
export async function leadsTeam(userId: string | null | undefined, team: { id: string; captainId: string | null }): Promise<boolean> {
  if (!userId) return false;
  if (team.captainId === userId) return true;
  return isViceCaptain(userId, team.id);
}
