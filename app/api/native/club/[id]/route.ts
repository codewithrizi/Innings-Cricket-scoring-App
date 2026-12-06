import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { clubHas } from "@/lib/club-roles";

export const dynamic = "force-dynamic";

/** A club: details, tournaments and series, teams, members, and what I may do. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  const user = await getSessionUser();
  const club = await prisma.club.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true } },
      members: { orderBy: { joinedAt: "asc" }, include: { user: { select: { playerCode: true, photoUrl: true, image: true } } } },
      tournaments: { orderBy: { createdAt: "desc" }, select: { id: true, title: true, status: true, format: true, seriesType: true, startDate: true, _count: { select: { teams: true } } } },
      teams: { orderBy: { createdAt: "desc" }, select: { id: true, name: true, shortName: true, logoUrl: true, primaryColor: true, code: true } },
      _count: { select: { followers: true } },
    },
  });
  if (!club) return NextResponse.json({ error: "Club not found." }, { status: 404 });
  const staff = { ownerId: club.ownerId, members: club.members.map((m) => ({ userId: m.userId, permissions: m.permissions })) };
  const canEdit = clubHas(staff, user?.id, "EDIT_CLUB");
  const canRun = clubHas(staff, user?.id, "TOURNAMENTS");
  const canMembers = clubHas(staff, user?.id, "MEMBERS");
  const following = user ? !!(await prisma.clubFollow.findUnique({ where: { clubId_userId: { clubId: id, userId: user.id } } })) : false;
  const isStaff = canEdit || canRun || canMembers;
  return NextResponse.json(
    {
      id: club.id,
      name: club.name,
      city: club.city,
      about: club.about,
      year: club.establishedYear,
      balls: club.ballTypes,
      logoUrl: club.logoUrl,
      color: club.primaryColor,
      owner: club.owner.name,
      followers: club._count.followers,
      following,
      canEdit,
      canRun,
      canMembers,
      tournaments: club.tournaments.filter((t) => t.status !== "DRAFT" || isStaff),
      teams: club.teams,
      members: club.members.map((m) => ({ id: m.id, name: m.displayName, role: m.role, userId: m.userId, playerCode: m.user?.playerCode ?? null, photo: m.user?.photoUrl ?? m.user?.image ?? m.photoUrl ?? null })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
