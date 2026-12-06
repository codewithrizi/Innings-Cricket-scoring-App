import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { awardChips, matchPerformers } from "@/lib/awards";
import { awardPhotos, potmPosterAllowed } from "@/app/award-actions";
import { featureOn } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

/** Player of the Match poster data: top performers with stat chips and photos, and whether this user may make it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  const m = await prisma.liveMatch.findUnique({ where: { id }, select: { id: true, status: true, setup: true, events: true, resultSummary: true, tournament: { select: { title: true } } } });
  if (!m) return NextResponse.json({ error: "Match not found." }, { status: 404 });
  const [allowed, on] = await Promise.all([potmPosterAllowed(id).catch(() => false), featureOn("potm")]);
  const performers = matchPerformers({ id, status: "COMPLETED", setup: m.setup, events: m.events });
  const ids = performers.map((p) => p.userId).filter((x): x is string => !!x);
  const photos = ids.length ? await awardPhotos(ids).catch(() => ({}) as Record<string, { photo: string | null; cut: string | null }>) : {};
  return NextResponse.json({
    allowed: allowed && on,
    finished: m.status === "COMPLETED",
    result: m.resultSummary,
    tournament: m.tournament?.title ?? null,
    performers: performers.map((p) => ({ name: p.name, team: p.team, userId: p.userId, line: p.line, chips: awardChips(p), photo: p.userId ? photos[p.userId]?.photo ?? null : null, cut: p.userId ? photos[p.userId]?.cut ?? null : null })),
  });
}
