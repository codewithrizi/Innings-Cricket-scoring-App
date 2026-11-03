import { prisma } from "@/lib/prisma";
import { CLUB_STAFF_SELECT, clubHas, type ClubStaff } from "@/lib/club-roles";

/**
 * Tournament admins: the organiser who created it, the owner of the club that hosts it,
 * and club members the owner gave "Run tournaments" (they can manage, edit and reset matches).
 */
export async function isTournamentAdmin(userId: string | null | undefined, tournamentId: string): Promise<boolean> {
  if (!userId) return false;
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, select: { organizerId: true, club: { select: CLUB_STAFF_SELECT } } });
  return !!t && adminOf(userId, t);
}

/** Same check when the tournament row (with its club staff) is already loaded. */
export function adminOf(userId: string | null | undefined, t: { organizerId: string; club?: ClubStaff }): boolean {
  return !!userId && (t.organizerId === userId || clubHas(t.club, userId, "TOURNAMENTS"));
}
