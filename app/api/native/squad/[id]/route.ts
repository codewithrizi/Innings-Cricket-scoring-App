import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { getTeamRecord } from "@/lib/team-record-db";

export const dynamic = "force-dynamic";

/** A permanent team (Team ID T-XXXXXX): players, record, what I may do with it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  const user = await getSessionUser();
  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true } },
      club: { select: { id: true, name: true } },
      players: { orderBy: { joinedAt: "asc" }, include: { user: { select: { playerCode: true, photoUrl: true, image: true } } } },
    },
  });
  if (!team) return NextResponse.json({ error: "Team not found." }, { status: 404 });
  const isCaptain = user?.id === team.ownerId;
  const record = await getTeamRecord(team.id, team.name).catch(() => null);
  return NextResponse.json(
    {
      id: team.id,
      code: team.code,
      name: team.name,
      shortName: team.shortName,
      logoUrl: team.logoUrl,
      color: team.primaryColor,
      city: team.city,
      captain: team.owner.name,
      club: team.club,
      isCaptain,
      players: team.players.map((p) => ({
        id: p.id,
        name: p.displayName,
        userId: p.userId,
        playerCode: p.user?.playerCode ?? null,
        photo: p.user?.photoUrl ?? p.user?.image ?? p.photoUrl ?? null,
        battingStyle: p.battingStyle,
        bowlingStyle: p.bowlingStyle,
        isCaptain: p.isCaptain,
        speciality: p.speciality,
        inviteToken: isCaptain && !p.userId ? p.inviteToken : null,
      })),
      record,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
