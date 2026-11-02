import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import FixtureStart, { type FixtureTeam } from "@/components/FixtureStart";
import { prisma } from "@/lib/prisma";
import { canScoreFixture } from "@/lib/scoring-access";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { DEFAULT_EXTRAS, DEFAULT_LOCAL_RULES, gullyPuffRules, presetRules, type BallKind, type ExtrasConfig, type LocalRules, type MatchRules } from "@/lib/scoring-engine";

export const dynamic = "force-dynamic";

const BALL_MAP: Record<string, BallKind> = { TENNIS: "TENNIS", HARD_TENNIS: "TENNIS", RUBBER: "TENNIS", TAPE: "TAPE", LEATHER: "HARD", PUFF: "PUFF" };

export default async function FixtureStartPage({ params }: { params: Promise<{ id: string; matchId: string }> }) {
  const { id, matchId } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/leagues/${id}/fixtures/${matchId}`);
  const m = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      tournament: true,
      homeTeam: { include: { squad: { where: { isActive: true }, orderBy: { joinedAt: "asc" } } } },
      awayTeam: { include: { squad: { where: { isActive: true }, orderBy: { joinedAt: "asc" } } } },
    },
  });
  if (!m || m.tournamentId !== id || !m.tournament || !m.homeTeam || !m.awayTeam) notFound();
  const t = m.tournament;
  const allowed = await canScoreFixture(user.id, { tournamentId: t.id, homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId });
  if (!allowed) redirect(`/leagues/${id}`);
  // Already being scored on another phone → hand over instead of starting a second copy
  const live = await prisma.liveMatch.findUnique({ where: { fixtureId: m.id }, select: { id: true } });
  if (live) redirect(`/match/${live.id}/takeover`);

  const ball = BALL_MAP[t.ballType] ?? "TENNIS";
  const mk = (tm: NonNullable<typeof m.homeTeam>): FixtureTeam => ({
    id: tm.id,
    name: tm.name,
    shortName: tm.shortName,
    logoUrl: tm.logoUrl && tm.logoUrl.startsWith("https://") ? tm.logoUrl : undefined,
    color: tm.primaryColor,
    players: tm.squad.map((p) => ({ id: p.id, name: p.displayName, isWicketKeeper: p.speciality === "WICKET_KEEPER", userId: p.userId ?? undefined })),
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

  return (
    <div>
      <PageHeader title={`${m.homeTeam.shortName} vs ${m.awayTeam.shortName}`} subtitle={`${t.title} · Match ${m.matchNumber ?? ""}`} back={`/leagues/${id}`} />
      <FixtureStart
        fixtureId={m.id}
        tournamentId={t.id}
        title={`${m.homeTeam.shortName} vs ${m.awayTeam.shortName}, ${t.title}`}
        ball={ball}
        rules={rules}
        home={mk(m.homeTeam)}
        away={mk(m.awayTeam)}
      />
    </div>
  );
}
