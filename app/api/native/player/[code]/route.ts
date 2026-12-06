import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { playerIdKeys, displayPlayerId } from "@/lib/username";
import { featureOn } from "@/lib/feature-flags";
import { careerNumbers } from "@/lib/badges-db";
import { badgesFor } from "@/lib/badges";
import { missionsFor } from "@/lib/missions";
import { recordsFor } from "@/lib/records-db";
import { ballTypeStatsFor } from "@/lib/ball-type-stats-db";
import { ensurePlayerCode } from "@/lib/profile";
import { adminFor } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** A player's profile and career (code "me" = the signed-in user). */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  let where: { id: string } | { playerCode: { in: string[] } };
  const me = await getSessionUser();
  if (code === "me") {
    if (!me) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
    await ensurePlayerCode(me.id).catch(() => undefined);
    where = { id: me.id };
  } else {
    const keys = playerIdKeys(decodeURIComponent(code));
    if (!keys.length) return NextResponse.json({ error: "Player not found." }, { status: 404 });
    where = { playerCode: { in: keys } };
  }
  const u = await prisma.user.findFirst({
    where,
    select: { id: true, playerCode: true, name: true, city: true, phone: true, email: true, photoUrl: true, photoCutUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true, stats: true, teamPlayers: { select: { team: { select: { id: true, name: true, shortName: true, primaryColor: true, logoUrl: true } } } } },
  });
  if (!u) return NextResponse.json({ error: "Player not found." }, { status: 404 });
  const [badgesOn, missionsOn, recordsOn] = await Promise.all([featureOn("badges"), featureOn("missions"), featureOn("records")]);
  const career = badgesOn || missionsOn ? (await careerNumbers([u.id]).catch(() => null))?.get(u.id) ?? null : null;
  const self = me?.id === u.id;
  return NextResponse.json(
    {
      id: u.id,
      playerCode: u.playerCode,
      displayId: displayPlayerId(u.playerCode),
      name: u.name,
      city: u.city,
      photo: u.photoUrl ?? u.image ?? null,
      cutout: u.photoCutUrl,
      playingRole: u.playingRole,
      battingStyle: u.battingStyle,
      bowlingStyle: u.bowlingStyle,
      phone: self ? u.phone : null,
      email: self ? u.email : null,
      self,
      isAdmin: self ? !!(await adminFor(u.id).catch(() => null)) : false,
      stats: u.stats,
      teams: u.teamPlayers.map((t) => t.team),
      badges: badgesOn && career ? badgesFor(career) : null,
      missions: missionsOn && career ? missionsFor(career) : null,
      records: recordsOn ? await recordsFor(u.id).catch(() => null) : null,
      ballStats: await ballTypeStatsFor(u.id).catch(() => null),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
