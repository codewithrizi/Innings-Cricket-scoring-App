import { prisma } from "@/lib/prisma";

/**
 * Tournament admins: the organiser who created it, and the owner of the club
 * that hosts it (club owners can manage, edit and reset every match in their club).
 */
export async function isTournamentAdmin(userId: string | null | undefined, tournamentId: string): Promise<boolean> {
  if (!userId) return false;
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, select: { organizerId: true, club: { select: { ownerId: true } } } });
  return !!t && (t.organizerId === userId || t.club?.ownerId === userId);
}

/** Same check when the tournament row (with its club owner) is already loaded. */
export function adminOf(userId: string | null | undefined, t: { organizerId: string; club?: { ownerId: string } | null }): boolean {
  return !!userId && (t.organizerId === userId || t.club?.ownerId === userId);
}
