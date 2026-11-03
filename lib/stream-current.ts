import { prisma } from "@/lib/prisma";
import { OVERLAY_LOCKED } from "@/lib/stream";

/**
 * The match a user's fixed scoreboard link shows right now: the newest unlocked match
 * they score, or one they unlocked with a code (live matches first).
 */
export async function currentOverlayMatch(userKey: string): Promise<string | null> {
  const u = await prisma.user.findUnique({ where: { overlayKey: userKey }, select: { id: true } });
  if (!u) return null;
  const tokens = await prisma.streamToken.findMany({ where: { redeemedById: u.id }, select: { liveMatchId: true, tournamentId: true }, take: 200, orderBy: { redeemedAt: "desc" } });
  const matchIds = tokens.map((t) => t.liveMatchId).filter(Boolean) as string[];
  const eventIds = tokens.map((t) => t.tournamentId).filter(Boolean) as string[];
  const unlocked = OVERLAY_LOCKED ? { OR: [{ overlayUnlocked: true }, { tournament: { overlayUnlocked: true } }] } : {};
  const rows = await prisma.liveMatch.findMany({
    where: {
      status: { not: "RESET" },
      AND: [unlocked, { OR: [{ scorerId: u.id }, { id: { in: matchIds } }, { tournamentId: { in: eventIds } }] }],
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
    select: { id: true, status: true },
  });
  const live = rows.find((r) => r.status !== "COMPLETED");
  return (live ?? rows[0])?.id ?? null;
}
