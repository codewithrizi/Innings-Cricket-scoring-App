import { prisma } from "@/lib/prisma";
import { publicCode } from "@/lib/codes";

/** Give a user their public Player ID if they don't have one yet. */
export async function ensurePlayerCode(userId: string): Promise<string> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { playerCode: true } });
  if (u?.playerCode) return u.playerCode;
  for (let i = 0; i < 5; i++) {
    const code = publicCode("P");
    try {
      await prisma.user.update({ where: { id: userId }, data: { playerCode: code } });
      return code;
    } catch {
      /* collision — retry */
    }
  }
  throw new Error("Could not assign a player id");
}
