import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

/**
 * The app owner. Always a super admin, whatever the database says, and the only one who can
 * make or remove other admins. Set SUPER_ADMIN_USER_ID to move ownership without a code change.
 */
export const OWNER_ID = process.env.SUPER_ADMIN_USER_ID || "cmvznew7e0000l808xqdrnkah";

export interface AdminUser {
  id: string;
  isOwner: boolean;
}

/** Fresh database check on every call — never trust a cached session role. */
export async function adminFor(userId: string | null | undefined): Promise<AdminUser | null> {
  if (!userId) return null;
  if (userId === OWNER_ID) return { id: userId, isOwner: true };
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  return u?.role === "ADMIN" ? { id: userId, isOwner: false } : null;
}

export async function currentAdmin(): Promise<AdminUser | null> {
  const s = await getSessionUser();
  return adminFor(s?.id);
}

export async function logAdmin(adminId: string, action: string, target: string, detail?: string) {
  await prisma.adminLog.create({ data: { adminId, action, target, detail: detail?.slice(0, 300) } }).catch(() => undefined);
}
