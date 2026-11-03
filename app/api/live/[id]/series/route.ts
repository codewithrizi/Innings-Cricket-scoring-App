import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { seriesLabel, seriesState } from "@/lib/series";

export const dynamic = "force-dynamic";

/** Series context for the live-stream scoreboard: "Match 2 of 3", "Lions lead 1-0". */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ series: null });
  const lm = await prisma.liveMatch.findUnique({ where: { id }, select: { fixtureId: true, tournament: { select: { id: true, seriesType: true, seriesLength: true } } } });
  const t = lm?.tournament;
  if (!lm || !t?.seriesType) return NextResponse.json({ series: null }, { headers: { "Cache-Control": "no-store" } });
  const [fixture, teams, matches] = await Promise.all([
    lm.fixtureId ? prisma.match.findUnique({ where: { id: lm.fixtureId }, select: { matchNumber: true, stage: true } }) : null,
    prisma.tournamentTeam.findMany({ where: { tournamentId: t.id, registrationStatus: "APPROVED" }, orderBy: { seed: "asc" }, select: { id: true, name: true } }),
    prisma.match.findMany({ where: { tournamentId: t.id }, orderBy: { matchNumber: "asc" }, select: { status: true, winnerTeamId: true, stage: true } }),
  ]);
  const label = seriesLabel(t.seriesType, t.seriesLength) ?? "Series";
  let headline: string | null = null;
  let matchText: string | null = null;
  if (t.seriesType === "BILATERAL" && teams.length === 2) {
    const s = seriesState(t.seriesLength ?? 3, teams, matches.filter((m) => m.stage === "FRIENDLY"));
    headline = s.played === 0 ? null : s.headline;
    if (fixture?.matchNumber) matchText = `Match ${fixture.matchNumber} of ${t.seriesLength ?? 3}`;
  } else if (fixture) {
    matchText = fixture.stage === "FINAL" ? "Final" : fixture.matchNumber ? `Match ${fixture.matchNumber}` : null;
  }
  return NextResponse.json({ series: { label, headline, matchText } }, { headers: { "Cache-Control": "no-store" } });
}
