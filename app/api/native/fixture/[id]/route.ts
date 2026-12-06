import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { canScoreFixture } from "@/lib/scoring-access";
import { getSessionUser } from "@/lib/session";
import { DEFAULT_EXTRAS, DEFAULT_LOCAL_RULES, gullyPuffRules, presetRules, type BallKind, type ExtrasConfig, type LocalRules, type MatchRules } from "@/lib/scoring-engine";

export const dynamic = "force-dynamic";

const BALL_MAP: Record<string, BallKind> = { TENNIS: "TENNIS", HARD_TENNIS: "TENNIS", RUBBER: "TENNIS", TAPE: "TAPE", LEATHER: "HARD", PUFF: "PUFF" };

/** What the app needs to start scoring a tournament fixture (same rules as the website's fixture page). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const m = await prisma.match.findUnique({
    where: { id },
    include: {
      tournament: true,
      homeTeam: { include: { squad: { where: { isActive: true }, orderBy: { joinedAt: "asc" } } } },
      awayTeam: { include: { squad: { where: { isActive: true }, orderBy: { joinedAt: "asc" } } } },
    },
  });
  if (!m || !m.tournament || !m.homeTeam || !m.awayTeam) return NextResponse.json({ error: "Fixture not found or teams not set yet." }, { status: 404 });
  const t = m.tournament;
  const allowed = await canScoreFixture(user.id, { tournamentId: t.id, homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId });
  if (!allowed) return NextResponse.json({ error: "Only the organiser or the two teams' captains can score this match." }, { status: 403 });
  const live = await prisma.liveMatch.findUnique({ where: { fixtureId: m.id }, select: { id: true } });

  const ball = BALL_MAP[t.ballType] ?? "TENNIS";
  const mk = (tm: NonNullable<typeof m.homeTeam>) => ({
    id: tm.id,
    name: tm.name,
    shortName: tm.shortName,
    logoUrl: tm.logoUrl && tm.logoUrl.startsWith("https://") ? tm.logoUrl : undefined,
    color: tm.primaryColor,
    players: tm.squad.map((p) => ({ id: p.id, name: p.displayName, isWicketKeeper: p.speciality === "WICKET_KEEPER", isCaptain: p.role === "TEAM_CAPTAIN", userId: p.userId ?? undefined })),
  });
  const extras = { ...DEFAULT_EXTRAS, ...((t.extrasConfig as Partial<ExtrasConfig>) ?? {}) };
  const local = { ...DEFAULT_LOCAL_RULES, ...((t.localRules as Partial<LocalRules>) ?? {}) };
  const rules: MatchRules =
    ball === "PUFF"
      ? gullyPuffRules(m.oversPerInnings, Math.max(m.homeTeam.squad.length, m.awayTeam.squad.length), { maxOversPerBowler: m.maxOversPerBowler ?? t.maxOversPerBowler })
      : presetRules(t.matchFormat === "T10" || t.matchFormat === "T20" || t.matchFormat === "ODI" ? t.matchFormat : "CUSTOM", m.oversPerInnings, {
          ballsPerOver: m.ballsPerOver,
          playersPerSide: m.playersPerSide,
          maxOversPerBowler: m.maxOversPerBowler ?? t.maxOversPerBowler,
          powerplayOvers: Math.min(t.powerplayOvers, m.oversPerInnings),
          lastManStands: t.lastManStands,
          extras,
          local,
        });
  return NextResponse.json({
    fixtureId: m.id,
    tournamentId: t.id,
    liveId: live?.id ?? null,
    title: `${m.homeTeam.shortName} vs ${m.awayTeam.shortName}, ${t.title}`,
    subtitle: `${t.title} · Match ${m.matchNumber ?? ""}`,
    ball,
    rules,
    home: mk(m.homeTeam),
    away: mk(m.awayTeam),
  });
}
