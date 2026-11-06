"use server";

import { prisma, hasDatabase } from "@/lib/prisma";

/** Public profile photos (and saved no-background copies) for award posters. */
export async function awardPhotos(userIds: string[]): Promise<Record<string, { photo: string | null; cut: string | null }>> {
  const ids = [...new Set(userIds.filter(Boolean))].slice(0, 20);
  if (!hasDatabase || !ids.length) return {};
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, photoUrl: true, image: true, photoCutUrl: true } });
  return Object.fromEntries(users.map((u) => [u.id, { photo: u.photoUrl ?? u.image ?? null, cut: u.photoCutUrl ?? null }]));
}
