"use server";

import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { canAwardPoster } from "@/lib/access";

/** Public profile photos (and saved no-background copies) for award posters. */
export async function awardPhotos(userIds: string[]): Promise<Record<string, { photo: string | null; cut: string | null }>> {
  const ids = [...new Set(userIds.filter(Boolean))].slice(0, 20);
  if (!hasDatabase || !ids.length) return {};
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, photoUrl: true, image: true, photoCutUrl: true } });
  return Object.fromEntries(users.map((u) => [u.id, { photo: u.photoUrl ?? u.image ?? null, cut: u.photoCutUrl ?? null }]));
}

/** May the signed-in user make this match's Player of the Match poster? (organiser / scorer / super admin) */
export async function potmPosterAllowed(liveMatchId: string): Promise<boolean> {
  if (!hasDatabase) return false;
  const me = await getSessionUser();
  return canAwardPoster(me?.id, liveMatchId);
}
