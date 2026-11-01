import { auth } from "@/auth";
import { hasDatabase } from "@/lib/prisma";

/** Session lookup that never throws (e.g. before AUTH_SECRET / DB are configured). */
export async function getSessionUser() {
  try {
    const s = await auth();
    return s?.user?.id ? s.user : null;
  } catch {
    return null;
  }
}

export { hasDatabase };
