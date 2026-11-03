"use server";

import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

/** The app registers this phone for notifications (signed-in users only). */
export async function savePushToken(token: string): Promise<boolean> {
  if (!hasDatabase || typeof token !== "string" || token.length < 20 || token.length > 4096) return false;
  const s = await getSessionUser();
  if (!s) return false;
  await prisma.pushToken.upsert({ where: { token }, create: { token, userId: s.id }, update: { userId: s.id } }).catch(() => undefined);
  return true;
}

/** Turn the fun weekend reminders on or off. */
export async function setFunReminders(on: boolean): Promise<void> {
  const s = await getSessionUser();
  if (!s || !hasDatabase) return;
  await prisma.user.update({ where: { id: s.id }, data: { notifyTips: on } });
}

export async function getFunReminders(): Promise<boolean | null> {
  const s = await getSessionUser();
  if (!s || !hasDatabase) return null;
  const u = await prisma.user.findUnique({ where: { id: s.id }, select: { notifyTips: true } });
  return u?.notifyTips ?? true;
}
