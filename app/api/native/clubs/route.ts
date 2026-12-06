import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { CLUB_STAFF_SELECT, clubHas } from "@/lib/club-roles";

export const dynamic = "force-dynamic";

/** Clubs (?mine=1 = clubs I own or belong to; ?run=1 = clubs I can create tournaments in). */
export async function GET(req: Request) {
  if (!hasDatabase) return NextResponse.json({ clubs: [] });
  const q = new URL(req.url).searchParams;
  const user = await getSessionUser();
  const mine = (q.get("mine") === "1" || q.get("run") === "1") && user;
  const rows = await prisma.club.findMany({
    where: mine ? { OR: [{ ownerId: user!.id }, { members: { some: { userId: user!.id } } }] } : {},
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { id: true, name: true, city: true, logoUrl: true, primaryColor: true, _count: { select: { members: true } }, ...CLUB_STAFF_SELECT },
  });
  const clubs = rows
    .filter((c) => q.get("run") !== "1" || clubHas(c, user?.id, "TOURNAMENTS"))
    .map(({ ownerId, members, ...c }) => ({ ...c, isOwner: ownerId === user?.id, canRun: clubHas({ ownerId, members }, user?.id, "TOURNAMENTS") }));
  return NextResponse.json({ clubs, signedIn: !!user }, { headers: { "Cache-Control": "no-store" } });
}
