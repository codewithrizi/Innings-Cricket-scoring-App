import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { adminOf } from "@/lib/tournament-admin";
import { scoringTeamIds } from "@/lib/scoring-access";
import { featureOn } from "@/lib/feature-flags";
import { registrationState } from "@/lib/registration";
import { membersOf } from "@/lib/rounds";
import { computePointsTable, type CompletedMatch } from "@/lib/points-table";
import { getTournamentStats } from "@/lib/tournament-stats-db";
import { matchName } from "@/lib/stages";
import type { LiveSummary } from "@/lib/live-summary";

export const dynamic = "force-dynamic";

/** Everything the native tournament screen shows: info, fixtures, points table, teams, (stats on ?stats=1). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  const user = await getSessionUser();
  const t = await prisma.tournament.findUnique({
    where: { id },
    include: {
      groups: { orderBy: { order: "asc" } },
      teams: { orderBy: { seed: "asc" }, include: { captain: { select: { name: true } }, squad: { where: { isActive: true }, orderBy: { joinedAt: "asc" } } } },
      matches: { orderBy: { matchNumber: "asc" }, include: { innings: { orderBy: { number: "asc" } } } },
      liveMatches: { select: { id: true, fixtureId: true, status: true, summary: true } },
      club: { select: { id: true, name: true, ...CLUB_STAFF_SELECT } },
    },
  });
  if (!t) return NextResponse.json({ error: "Tournament not found." }, { status: 404 });
  const isHead = adminOf(user?.id, t);
  const leads = t.teams.some((x) => (x.captainId && x.captainId === user?.id) || (!!user && x.squad.some((p) => p.userId === user.id && p.role === "VICE_CAPTAIN")));
  if (t.status === "DRAFT" && !isHead && !leads) return NextResponse.json({ error: "The organiser hasn't published this yet." }, { status: 403 });

  const { teamIds: myTeamIds } = await scoringTeamIds(user?.id, t.id);
  const approved = t.teams.filter((x) => x.registrationStatus === "APPROVED");
  const regTaken = t.teams.filter((x) => x.registrationStatus === "APPROVED" || x.registrationStatus === "SUBMITTED").length;
  const liveByFixture = new Map(t.liveMatches.filter((l) => l.fixtureId).map((l) => [l.fixtureId!, l]));
  const teamOf = (tid: string | null) => t.teams.find((x) => x.id === tid);

  const completed: CompletedMatch[] = t.matches
    .filter((m) => m.status === "COMPLETED" && m.resultType && m.homeTeamId && m.awayTeamId && (m.stage === "LEAGUE" || m.stage === "GROUP" || m.stage === "FRIENDLY"))
    .map((m) => ({
      id: m.id,
      homeTeamId: m.homeTeamId!,
      awayTeamId: m.awayTeamId!,
      resultType: m.resultType!,
      winnerTeamId: m.winnerTeamId,
      oversPerInnings: m.oversPerInnings,
      ballsPerOver: m.ballsPerOver,
      innings: m.innings.map((i) => ({ teamId: i.battingTeamId, runs: i.runs, legalBalls: i.legalBalls, allOut: i.allOut })),
    }));
  const pts = { win: t.pointsForWin, tie: t.pointsForTie, noResult: t.pointsForNoResult, loss: t.pointsForLoss };
  const tables =
    t.format === "GROUP_STAGE_KNOCKOUT" && t.groups.length
      ? t.groups.map((g) => {
          const teams = membersOf(g, approved);
          const gm = new Set(t.matches.filter((m) => m.groupId === g.id).map((m) => m.id));
          return { name: g.name, rows: computePointsTable(teams, completed.filter((m) => gm.has(m.id)), pts) };
        })
      : t.format !== "KNOCKOUT"
        ? [{ name: "Standings", rows: computePointsTable(approved, completed, pts) }]
        : [];

  const wantStats = new URL(req.url).searchParams.get("stats") === "1";
  return NextResponse.json(
    {
      id: t.id,
      title: t.title,
      city: t.city,
      venue: t.venue,
      status: t.status,
      format: t.format,
      seriesType: t.seriesType,
      oversPerInnings: t.oversPerInnings,
      playersPerSide: t.playersPerSide,
      startDate: t.startDate,
      endDate: t.endDate,
      club: t.club ? { id: t.club.id, name: t.club.name } : null,
      isHead,
      myTeamIds,
      registration: { on: await featureOn("registration"), state: registrationState(t, regTaken), entryFee: t.entryFee, deadline: t.registrationDeadline, methods: t.paymentMethods ?? [], paymentLink: t.paymentLink, prizeInfo: t.prizeInfo, note: t.registrationNote, contactPhone: t.contactPhone },
      teams: t.teams.map((x) => ({
        id: x.id,
        name: x.name,
        shortName: x.shortName,
        logoUrl: x.logoUrl,
        color: x.primaryColor,
        status: x.registrationStatus,
        captain: x.captain?.name ?? null,
        squad: x.squad.map((p) => ({ id: p.id, name: p.displayName, role: p.role, userId: p.userId })),
      })),
      matches: t.matches.map((m) => {
        const live = liveByFixture.get(m.id);
        return {
          id: m.id,
          number: m.matchNumber,
          name: m.stage === "LEAGUE" || m.stage === "GROUP" || m.stage === "FRIENDLY" ? `Match ${m.matchNumber ?? ""}`.trim() : matchName(m.stage, m.bracketSlot),
          stage: m.stage,
          status: m.status,
          scheduledAt: m.scheduledAt,
          venue: m.venue,
          overs: m.oversPerInnings,
          home: teamOf(m.homeTeamId) ? { id: m.homeTeamId, name: teamOf(m.homeTeamId)!.name, short: teamOf(m.homeTeamId)!.shortName } : null,
          away: teamOf(m.awayTeamId) ? { id: m.awayTeamId, name: teamOf(m.awayTeamId)!.name, short: teamOf(m.awayTeamId)!.shortName } : null,
          result: m.resultSummary,
          canScore: !!(m.homeTeamId && m.awayTeamId && (isHead || myTeamIds.includes(m.homeTeamId) || myTeamIds.includes(m.awayTeamId))),
          live: live ? { id: live.id, status: live.status, summary: live.summary as unknown as LiveSummary } : null,
        };
      }),
      tables,
      stats: wantStats ? await getTournamentStats(id).catch(() => null) : undefined,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
