import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { membersOf, planBreakdown, readPlan } from "@/lib/rounds";
import { SERIES_TEAMS, seriesLabel, seriesState, type SeriesType } from "@/lib/series";
import { PLAYOFF_ORDER, STAGE_LABEL, matchName } from "@/lib/stages";
import AddMatchForm from "@/components/AddMatchForm";
import TournamentStatsView from "@/components/TournamentStatsView";
import { getTournamentStats } from "@/lib/tournament-stats-db";
import { adminOf } from "@/lib/tournament-admin";
import { scoringTeamIds } from "@/lib/scoring-access";
import Link from "next/link";
import { featureOn } from "@/lib/feature-flags";
import { notFound } from "next/navigation";
import { CalendarDays, ImageIcon, MapPin, Pencil, Play, Plus, Shuffle, Trophy } from "lucide-react";
import DbNotice from "@/components/DbNotice";
import AddTeamForm from "@/components/AddTeamForm";
import EnrollByCode from "@/components/EnrollByCode";
import CopyLink from "@/components/CopyLink";
import ReviewPanel from "@/components/ReviewPanel";
import RegistrationSettings from "@/components/RegistrationSettings";
import PaymentReview from "@/components/PaymentReview";
import { pkDate } from "@/lib/poster-dates";
import { registrationState, rupees, type PaymentMethod } from "@/lib/registration";
import RosterList from "@/components/RosterList";
import AutoRefresh from "@/components/AutoRefresh";
import { autoAssignPools, fillPlayoffs, generateFixtures, publishTournament } from "@/app/actions";
import BulkTeamsForm from "@/components/BulkTeamsForm";
import { addPool, setTeamPool } from "@/app/team-actions";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { computePointsTable, formatNrr, runsOverOvers, type CompletedMatch } from "@/lib/points-table";
import type { LiveSummary } from "@/lib/live-summary";

export const dynamic = "force-dynamic";

const KO_ORDER = PLAYOFF_ORDER;
const FORMAT_LABEL: Record<string, string> = {
  FRIENDLY_SERIES: "Series",
  SINGLE_ROUND_ROBIN: "Round robin",
  DOUBLE_ROUND_ROBIN: "Double round robin",
  KNOCKOUT: "Knockout",
  GROUP_STAGE_KNOCKOUT: "Pools + playoffs",
};
type Tab = "matches" | "table" | "stats" | "teams" | "manage";

export default async function LeagueDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  if (!hasDatabase) return <DbNotice />;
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
  if (!t) notFound();

  const isHead = adminOf(user?.id, t);
  // Drafts: only the organiser, club staff and the teams' captains / vice-captains can open them
  if (t.status === "DRAFT" && !isHead && !t.teams.some((x) => (x.captainId && x.captainId === user?.id) || (!!user && x.squad.some((p) => p.userId === user.id && p.role === "VICE_CAPTAIN")))) {
    return (
      <div className="px-6 pt-24 text-center">
        <p className="text-[18px] font-bold text-ink">Not published yet</p>
        <p className="mt-2 text-[14px] text-steel-500">The organiser is still setting up this {t.seriesType ? "series" : "tournament"}. It shows here once they publish it.</p>
      </div>
    );
  }
  const { teamIds: myTeamIds } = await scoringTeamIds(user?.id, t.id);
  const regOn = await featureOn("registration");
  const regTaken = t.teams.filter((x) => x.registrationStatus === "APPROVED" || x.registrationStatus === "SUBMITTED").length;
  const regState = registrationState(t, regTaken);
  const tab: Tab = tabParam === "table" || tabParam === "stats" || tabParam === "teams" || (tabParam === "manage" && isHead) ? (tabParam as Tab) : "matches";
  const team = (tid: string | null) => t.teams.find((x) => x.id === tid);
  const approved = t.teams.filter((x) => x.registrationStatus === "APPROVED");
  const pending = t.teams.filter((x) => x.registrationStatus === "SUBMITTED");
  const liveByFixture = new Map(t.liveMatches.filter((l) => l.fixtureId).map((l) => [l.fixtureId!, l]));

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
          return { name: g.name, round: g.round, rows: computePointsTable(teams, completed.filter((m) => gm.has(m.id)), pts) };
        })
      : t.format !== "KNOCKOUT"
        ? [{ name: "Standings", round: 1, rows: computePointsTable(approved, completed, pts) }]
        : [];
  const plan = readPlan(t.roundsPlan);
  const advancing = t.format === "GROUP_STAGE_KNOCKOUT" ? t.teamsAdvancingPerGroup : 0;
  const advancingIn = (round: number) => (plan ? plan[round - 1]?.advance ?? advancing : advancing);
  const round1Groups = t.groups.filter((g) => g.round <= 1);
  const STAGE_RANK = ["FRIENDLY", "LEAGUE", "GROUP", ...PLAYOFF_ORDER];
  const stages = [...new Set(t.matches.map((m) => m.stage))].sort((a, b) => STAGE_RANK.indexOf(a) - STAGE_RANK.indexOf(b));
  const groupStageDone = t.matches.some((m) => m.stage === "GROUP") && t.matches.filter((m) => m.stage === "GROUP").every((m) => m.status === "COMPLETED");

  const series =
    t.seriesType === "BILATERAL" && approved.length === 2
      ? seriesState(
          t.seriesLength ?? 3,
          approved.map((x) => ({ id: x.id, name: x.name })),
          t.matches.filter((m) => m.stage === "FRIENDLY").map((m) => ({ status: m.status, winnerTeamId: m.winnerTeamId })),
        )
      : null;
  const statsData = tab === "stats" ? await getTournamentStats(id).catch(() => null) : null;
  const TABS: { id: Tab; label: string }[] = [
    { id: "matches", label: "Matches" },
    { id: "table", label: "Table" },
    { id: "stats", label: "Stats" },
    { id: "teams", label: "Teams" },
    ...(isHead ? [{ id: "manage" as Tab, label: pending.length ? `Manage (${pending.length})` : "Manage" }] : []),
  ];

  return (
    <div className="pb-8">
      <AutoRefresh every={20000} />
      <header className="navy-band px-4 pt-4">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amberx/20 text-amberx">
            <Trophy size={24} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[21px] font-bold leading-tight">{t.title}</h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-white/60">
              <span className="flex items-center gap-1">
                <MapPin size={11} /> {t.city}
              </span>
              <span>{seriesLabel(t.seriesType, t.seriesLength) ?? FORMAT_LABEL[t.format]}</span>
              <span>{t.oversPerInnings} overs</span>
              <span>{approved.length} teams</span>
            </p>
          </div>
        </div>
        <nav className="no-scrollbar mt-4 flex gap-6 overflow-x-auto" aria-label="Tournament sections">
          {TABS.map((x) => (
            <Link key={x.id} href={`/leagues/${id}?tab=${x.id}`} className={`relative shrink-0 pb-2.5 text-[15px] font-semibold ${tab === x.id ? "text-white" : "text-white/45"}`}>
              {x.label}
              {tab === x.id && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[#FF5A6E]" />}
            </Link>
          ))}
        </nav>
      </header>

      {isHead && (
        <div className="px-4 pt-4">
          <div className="flex gap-2">
            <Link href={`/leagues/${id}/poster`} className="btn-ghost flex-1 !py-2.5 text-[14px]">
              <ImageIcon size={16} /> {t.seriesType ? "Series" : "Tournament"} poster
            </Link>
            <Link href={`/leagues/${id}/format`} className="btn-ghost flex-1 !py-2.5 text-[14px]">
              <Trophy size={16} /> Format poster
            </Link>
          </div>
          {(await featureOn("certificates")) && (
            <Link href={`/leagues/${id}/certificates`} className="btn-ghost mt-2 w-full !py-2.5 text-[14px]">
              🎖️ Certificates (winner, runner-up, best players)
            </Link>
          )}
        </div>
      )}

      {regOn && regState.open && (
        <div className="px-4 pt-3">
          <Link href={`/leagues/${id}/register`} className="flex items-center gap-3 rounded-2xl bg-pitch px-4 py-3 text-white">
            <span className="text-[22px]">📝</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">Registration open</span>
              <span className="block text-[12px] text-white/80">
                {t.entryFee ? `Entry ${rupees(t.entryFee)}` : "Free entry"}
                {t.targetTeams ? ` · ${regTaken}/${t.targetTeams} teams` : ""}
                {t.registrationDeadline ? ` · till ${t.registrationDeadline.toLocaleDateString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short" })}` : ""}
              </span>
            </span>
            <span className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-[13px] font-bold text-pitch-deep">Register</span>
          </Link>
        </div>
      )}

      {isHead && (await featureOn("awards")) && <div className="px-4 pt-3">
        <Link href={`/leagues/${id}/awards`} className="flex items-center gap-3 rounded-2xl bg-[#FFF8E1] px-4 py-3">
          <span className="text-[22px]">🏆</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-ink">{t.seriesType ? "Series" : "Tournament"} awards</span>
            <span className="block text-[12px] text-steel-500">Player of the {t.seriesType ? "Series" : "Tournament"}, best batter, best bowler posters</span>
          </span>
        </Link>
      </div>}

      {t.status === "DRAFT" && isHead && (
        <div className="mx-4 mt-4 rounded-2xl border-2 border-amberx bg-amberx/10 p-4">
          <p className="text-[15px] font-bold text-ink">
            Draft · {approved.length}
            {t.targetTeams ? ` of ${t.targetTeams}` : ""} teams added
          </p>
          <p className="mt-1 text-[13px] text-steel-700">Only you and your club staff can see it. Keep adding teams any time; nothing is lost. Publish when you are ready so everyone can see it.</p>
          <div className="mt-3 flex gap-2">
            <Link href={`/leagues/${id}?tab=manage#teams`} className="btn-ghost flex-1 !py-2.5 text-[14px]">
              <Plus size={16} /> Add teams
            </Link>
            <form action={publishTournament.bind(null, id)} className="flex-1">
              <button className="btn-primary w-full !py-2.5 text-[14px]">Publish</button>
            </form>
          </div>
        </div>
      )}

      {tab === "matches" && (
        <div className="space-y-5 p-4">
          {series && (
            <section className="overflow-hidden rounded-3xl bg-navy text-white shadow-lg shadow-black/10">
              <p className="px-4 pt-3 text-center text-[12px] font-semibold text-white/55">Best of {t.seriesLength ?? 3} series</p>
              <div className="flex items-center justify-center gap-4 px-4 py-3">
                {approved.map((x, i) => (
                  <div key={x.id} className={`flex min-w-0 flex-1 items-center gap-2 ${i === 0 ? "justify-end text-right" : "flex-row-reverse justify-end text-left"}`}>
                    <span className="truncate text-[15px] font-bold">{x.shortName || x.name}</span>
                    <TeamBadge t={x} />
                  </div>
                )).flatMap((el, i) => (i === 0 ? [el, <span key="score" className="display shrink-0 text-[34px] font-bold leading-none text-amberx">{series.wins[approved[0].id]}<span className="px-1.5 text-white/40">-</span>{series.wins[approved[1].id]}</span>] : [el]))}
              </div>
              <p className={`px-4 pb-1 text-center text-[14px] font-bold ${series.winnerId || series.drawn ? "text-amberx" : "text-white"}`}>{series.headline}</p>
              <p className="px-4 pb-3 text-center text-[11px] text-white/50">
                {series.played} played · {series.remaining} left{series.noResult ? ` · ${series.noResult} no result` : ""}
                {series.deadRubbers > 0 && series.remaining > 0 ? " · remaining matches are dead rubbers" : ""}
              </p>
            </section>
          )}
          {t.matches.length === 0 && (
            <div className="metal-card p-5 text-center">
              <CalendarDays className="mx-auto text-steel-500" />
              <p className="mt-2 font-semibold text-ink">Fixtures not created yet</p>
              <p className="mt-1 text-[13px] text-steel-500">{isHead ? "Add your teams, then create the fixtures." : "The organiser will publish the schedule soon."}</p>
              {isHead && (
                <Link href={`/leagues/${id}?tab=manage#teams`} className="btn-primary mt-4 w-full">
                  <Plus size={17} /> Add teams
                </Link>
              )}
            </div>
          )}
          {stages.map((stage) => {
            const list = t.matches.filter((m) => m.stage === stage);
            const blocks = stage === "GROUP" ? t.groups.map((g) => ({ name: g.name, list: list.filter((m) => m.groupId === g.id) })) : [{ name: STAGE_LABEL[stage], list }];
            return blocks.map((block) =>
              block.list.length === 0 ? null : (
                <section key={`${stage}-${block.name}`}>
                  <h2 className="mb-2 text-[13px] font-bold text-steel-500">{block.name}</h2>
                  <div className="space-y-2">
                    {block.list.map((m) => {
                      const live = liveByFixture.get(m.id);
                      const sum = live?.summary as LiveSummary | undefined;
                      const home = team(m.homeTeamId);
                      const away = team(m.awayTeamId);
                      const canScore =
                        !live && m.status !== "COMPLETED" && !!home && !!away && home.registrationStatus === "APPROVED" && away.registrationStatus === "APPROVED" && (isHead || myTeamIds.has(home.id) || myTeamIds.has(away.id));
                      const mayScore = !!home && !!away && (isHead || myTeamIds.has(home.id) || myTeamIds.has(away.id));
                      const canTakeOver = !!live && live.status !== "COMPLETED" && mayScore;
                      const scoreOf = (tid: string | undefined) => sum?.teams.find((x) => x.id === tid);
                      return (
                        <div key={m.id} className="metal-card p-4">
                          <div className="flex items-center justify-between text-[12px] text-steel-500">
                            <span>
                              {t.seriesType === "BILATERAL" ? `Match ${m.matchNumber} of ${t.seriesLength ?? 3}` : `Match ${m.matchNumber}`}
                              {matchName(m.stage, m.bracketSlot) ? ` · ${matchName(m.stage, m.bracketSlot)}` : ""}
                            </span>
                            {live && live.status !== "COMPLETED" ? (
                              <span className="flex items-center gap-1 rounded bg-leather px-1.5 py-0.5 text-[10px] font-bold text-white">
                                <span className="h-1.5 w-1.5 animate-livepulse rounded-full bg-white" /> LIVE
                              </span>
                            ) : (
                              <span>{m.status === "COMPLETED" ? "Result" : "Upcoming"}</span>
                            )}
                          </div>
                          {[home, away].map((tm, i) => {
                            const sc = scoreOf(tm?.id);
                            return (
                              <div key={i} className="mt-2 flex items-center justify-between">
                                <span className={`flex items-center gap-2 text-[15px] ${m.winnerTeamId && m.winnerTeamId === tm?.id ? "font-bold text-ink" : "text-ink-2"}`}>
                                  <TeamBadge t={tm} />
                                  {tm?.name ?? "To be decided"}
                                </span>
                                {sc && sc.runs !== null && (
                                  <span className="font-bold tabular text-ink">
                                    {sc.runs}-{sc.wickets} <span className="text-[12px] font-normal text-steel-500">({sc.overs})</span>
                                  </span>
                                )}
                              </div>
                            );
                          })}
                          {(m.resultSummary || sum?.need) && (
                            <p className={`mt-2 text-[13px] font-semibold ${m.resultSummary ? "text-pitch" : "text-amberx-soft"}`}>{m.resultSummary ?? `Need ${sum!.need!.runs} in ${sum!.need!.balls} balls`}</p>
                          )}
                          {(live || canScore || canTakeOver || isHead) && (
                            <div className="mt-3 flex gap-2">
                              {live && (
                                <Link href={`/match/${live.id}`} className="btn-ghost flex-1 !py-2.5 text-[14px]">
                                  {live.status === "COMPLETED" ? "Scorecard" : "Watch live"}
                                </Link>
                              )}
                              {canTakeOver && (
                                <Link href={`/match/${live!.id}/takeover`} className="btn-primary flex-1 !py-2.5 text-[14px]">
                                  <Play size={15} /> Score
                                </Link>
                              )}
                              {isHead && m.homeTeamId && m.awayTeamId && m.status !== "COMPLETED" && (
                                <Link href={`/leagues/${id}/fixtures/${m.id}/poster`} aria-label="Match poster" className="btn-ghost !px-3.5 !py-2.5 text-[14px]">
                                  <ImageIcon size={15} />
                                </Link>
                              )}
                              {isHead && (
                                <Link href={`/leagues/${id}/fixtures/${m.id}/edit`} aria-label={`Edit match ${m.matchNumber ?? ""}`} className="btn-ghost !px-3.5 !py-2.5 text-[14px]">
                                  <Pencil size={15} /> Edit
                                </Link>
                              )}
                              {canScore && (
                                <Link href={`/leagues/${id}/fixtures/${m.id}`} className="btn-primary flex-1 !py-2.5 text-[14px]">
                                  <Play size={15} /> Start scoring
                                </Link>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ),
            );
          })}
          {t.matches.some((m) => KO_ORDER.includes(m.stage)) && (
            <section>
              <h2 className="mb-2 text-[13px] font-bold text-steel-500">Bracket</h2>
              <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                {KO_ORDER.filter((s) => t.matches.some((m) => m.stage === s)).map((stage) => (
                  <div key={stage} className="flex w-[170px] shrink-0 flex-col justify-around gap-3">
                    <span className="text-[12px] font-bold text-steel-500">{STAGE_LABEL[stage]}</span>
                    {t.matches
                      .filter((m) => m.stage === stage)
                      .map((m) => (
                        <div key={m.id} className={`metal-card p-3 ${stage === "FINAL" ? "ring-2 ring-amberx" : ""}`}>
                          <span className="text-[10px] font-bold text-steel-500">{matchName(m.stage, m.bracketSlot)}</span>
                          {[m.homeTeamId, m.awayTeamId].map((tid, k) => (
                            <p key={k} className={`mt-1 truncate text-[13px] ${m.winnerTeamId && m.winnerTeamId === tid ? "font-bold text-pitch" : "text-ink-2"}`}>
                              {team(tid)?.name ?? "TBD"}
                            </p>
                          ))}
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "table" && (
        <div className="space-y-4 p-4">
          {tables.length === 0 && <p className="text-center text-[14px] text-steel-500">Knockout tournaments don&apos;t have a points table — see the bracket under Matches.</p>}
          {tables.map((tbl) => (
            <section key={tbl.name} className="metal-card overflow-hidden">
              <div className="bg-navy-2 px-4 py-2.5 text-[14px] font-bold text-white">{tbl.name}</div>
              <table className="w-full text-[13px] tabular">
                <thead className="bg-canvas text-[11px] text-steel-500">
                  <tr>
                    <th className="py-2 pl-4 text-left font-semibold">Team</th>
                    <th className="text-right font-semibold">P</th>
                    <th className="text-right font-semibold">W</th>
                    <th className="text-right font-semibold">L</th>
                    <th className="text-right font-semibold">NR</th>
                    <th className="text-right font-semibold">NRR</th>
                    <th className="pr-4 text-right font-semibold">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {tbl.rows.map((r, i) => (
                    <tr key={r.teamId} className={`border-t border-black/[0.05] ${advancingIn(tbl.round) && i < advancingIn(tbl.round) ? "bg-pitch/[0.06]" : ""}`}>
                      <td className="py-2.5 pl-4">
                        <Link href={`/teams/${r.teamId}`} className="flex items-center gap-2 font-medium text-ink">
                          <span className="w-4 text-steel-500">{i + 1}</span>
                          <TeamBadge t={team(r.teamId)} small />
                          <span className="truncate">{team(r.teamId)?.shortName ?? r.name}</span>
                        </Link>
                      </td>
                      <td className="text-right">{r.played}</td>
                      <td className="text-right">{r.won}</td>
                      <td className="text-right">{r.lost}</td>
                      <td className="text-right">{r.tied + r.noResult}</td>
                      <td className={`text-right ${r.nrr >= 0 ? "text-pitch" : "text-leather"}`}>{formatNrr(r.nrr)}</td>
                      <td className="pr-4 text-right font-bold">{r.points}</td>
                    </tr>
                  ))}
                  {tbl.rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-4 text-center text-steel-500">
                        No approved teams yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {advancingIn(tbl.round) > 0 && (
                <p className="px-4 py-2 text-[11px] text-steel-500">
                  Top {advancingIn(tbl.round)} go to {plan && tbl.round < plan.length ? `round ${tbl.round + 1}` : "the playoffs"}.
                </p>
              )}
              {tbl.rows.some((r) => r.oversFaced > 0) && (
                <details className="border-t border-black/[0.06]">
                  <summary className="cursor-pointer px-4 py-2.5 text-[12px] font-semibold text-link">How NRR is worked out</summary>
                  <table className="w-full text-[12px] tabular">
                    <thead className="bg-canvas text-[11px] text-steel-500">
                      <tr>
                        <th className="py-1.5 pl-4 text-left font-semibold">Team</th>
                        <th className="text-right font-semibold">For</th>
                        <th className="text-right font-semibold">Against</th>
                        <th className="pr-4 text-right font-semibold">NRR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tbl.rows.map((r) => (
                        <tr key={r.teamId} className="border-t border-black/[0.05]">
                          <td className="py-1.5 pl-4 font-medium text-ink">{team(r.teamId)?.shortName ?? r.name}</td>
                          <td className="text-right">{runsOverOvers(r.runsFor, r.oversFaced, t.ballsPerOver)}</td>
                          <td className="text-right">{runsOverOvers(r.runsAgainst, r.oversBowled, t.ballsPerOver)}</td>
                          <td className={`pr-4 text-right font-semibold ${r.nrr >= 0 ? "text-pitch" : "text-leather"}`}>{formatNrr(r.nrr)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="px-4 pb-3 pt-2 text-[11px] leading-relaxed text-steel-500">
                    ICC method: runs scored ÷ overs faced, minus runs conceded ÷ overs bowled. Overs count balls (15.4 = 15⅔ overs). A side bowled out is charged its full {t.oversPerInnings} overs. No-results and super overs are left out. Level on points: NRR, then head-to-head, then wins.
                  </p>
                </details>
              )}
            </section>
          ))}
        </div>
      )}

      {tab === "stats" && statsData && (
        <div className="p-4">
          <TournamentStatsView stats={statsData.stats} links={statsData.links} />
        </div>
      )}

      {tab === "teams" && (
        <div className="space-y-2 p-4">
          {isHead && (
            <Link href={`/leagues/${id}?tab=manage#teams`} className="btn-primary w-full">
              <Plus size={17} /> Add teams
            </Link>
          )}
          {approved.length === 0 && <p className="text-center text-[14px] text-steel-500">No approved teams yet.</p>}
          {approved.map((tm) => (
            <Link key={tm.id} href={`/teams/${tm.id}`} className="metal-card flex items-center gap-3 p-3.5">
              <TeamBadge t={tm} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-ink">{tm.name}</p>
                <p className="text-[12px] text-steel-500">
                  {tm.squad.length} players{tm.groupId ? ` · ${t.groups.find((g) => g.id === tm.groupId)?.name}` : ""}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {tab === "manage" && isHead && (
        <div className="space-y-5 p-4">
          <CopyLink label="Tournament link — anyone can follow without signing in" path={`/leagues/${id}`} shareText={`Follow ${t.title} live on Innings`} />

          {regOn && (
            <section>
              <h2 className="mb-2 text-[15px] font-bold text-ink">Registration and entry fee</h2>
              <RegistrationSettings
                tournamentId={id}
                initial={{
                  open: t.registrationOpen,
                  entryFee: t.entryFee,
                  deadline: pkDate(t.registrationDeadline),
                  methods: (Array.isArray(t.paymentMethods) ? t.paymentMethods : []) as unknown as PaymentMethod[],
                  paymentLink: t.paymentLink ?? "",
                  prizeInfo: t.prizeInfo ?? "",
                  note: t.registrationNote ?? "",
                  contactPhone: t.contactPhone ?? "",
                }}
              />
              <div className="mt-2">
                <CopyLink label="Registration link — share it in WhatsApp groups" path={`/leagues/${id}/register`} shareText={`Register your team for ${t.title}${t.entryFee ? ` (entry ${rupees(t.entryFee)})` : ""} on Innings`} />
              </div>
            </section>
          )}

          {pending.length > 0 && (
            <section>
              <h2 className="mb-2 text-[15px] font-bold text-ink">Team requests</h2>
              <div className="space-y-3">
                {pending.map((tm) => (
                  <div key={tm.id} className="metal-card overflow-hidden">
                    <div className="flex items-center gap-3 p-4">
                      <TeamBadge t={tm} />
                      <div>
                        <p className="font-semibold text-ink">{tm.name}</p>
                        <p className="text-[12px] text-steel-500">
                          Captain {tm.captain?.name ?? "—"} · {tm.squad.length} players
                        </p>
                      </div>
                    </div>
                    <RosterList players={tm.squad.map((p) => ({ id: p.id, name: p.displayName, photoUrl: p.photoUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle }))} />
                    <div className="space-y-3 border-t border-black/[0.06] p-4">
                      {tm.selfRegistered && tm.reviewNote && <p className="rounded-lg bg-canvas px-3 py-2 text-[13px] text-steel-700">Message: {tm.reviewNote}</p>}
                      {!!t.entryFee && tm.selfRegistered && <PaymentReview entryId={tm.id} status={tm.paymentStatus} paymentRef={tm.paymentRef} proofUrl={tm.paymentProofUrl} fee={rupees(t.entryFee)} />}
                      <ReviewPanel teamId={tm.id} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section id="teams" className="scroll-mt-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-ink">All teams</h2>
              {t.format === "GROUP_STAGE_KNOCKOUT" && (
                <div className="flex items-center gap-3">
                  {t.matches.length === 0 && round1Groups.length > 1 && (
                    <form action={autoAssignPools.bind(null, id)}>
                      <button className="flex items-center gap-1 text-[13px] font-semibold text-link">
                        <Shuffle size={14} /> Auto pools
                      </button>
                    </form>
                  )}
                  <form action={addPool.bind(null, id)}>
                    <button className="flex items-center gap-1 text-[13px] font-semibold text-link">
                      <Plus size={14} /> Add pool
                    </button>
                  </form>
                </div>
              )}
            </div>
            <div className="space-y-2">
              {t.teams.map((tm) => (
                <div key={tm.id} className="metal-card p-3.5">
                  <div className="flex items-center gap-3">
                    <TeamBadge t={tm} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/teams/${tm.id}`} className="block truncate font-semibold text-ink">
                        {tm.name}
                      </Link>
                      <p className="text-[12px] text-steel-500">
                        {tm.registrationStatus.toLowerCase()}
                        {t.entryFee && tm.selfRegistered ? ` · fee ${tm.paymentStatus === "PAID" ? "paid ✓" : tm.paymentStatus === "WAIVED" ? "waived" : tm.paymentStatus === "CLAIMED" ? "to check" : "not paid"}` : ""}
                      </p>
                    </div>
                    {t.format === "GROUP_STAGE_KNOCKOUT" && round1Groups.length > 0 && (
                      <form action={setTeamPool.bind(null, tm.id)} className="flex items-center gap-1">
                        <select name="groupId" defaultValue={tm.groupId ?? ""} className="rounded-lg border border-black/15 bg-white px-2 py-1.5 text-[13px]" aria-label={`Pool for ${tm.name}`}>
                          <option value="">No pool</option>
                          {round1Groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                        </select>
                        <button className="rounded-lg bg-navy px-2 py-1.5 text-[12px] font-bold text-white">Set</button>
                      </form>
                    )}
                  </div>
                  {!tm.captainId && <CopyLink label="Captain invite link" path={`/claim-team/${tm.captainInviteToken}`} shareText={`You're invited to captain ${tm.name} in ${t.title} on Innings`} />}
                </div>
              ))}
            </div>
            <BulkTeamsForm tournamentId={id} />
            <EnrollByCode tournamentId={id} />
            <AddTeamForm tournamentId={id} />
          </section>

          <section className="metal-card space-y-2 p-4">
            <h2 className="text-[15px] font-bold text-ink">Fixtures</h2>
            {t.matches.length === 0 ? (
              <>
                <p className="text-[13px] text-steel-500">
                  {approved.length} approved team{approved.length === 1 ? "" : "s"}.{" "}
                  {t.format === "GROUP_STAGE_KNOCKOUT" ? "Each pool plays a round robin; the top teams fill the playoff bracket." : "Fixtures are created automatically for the format."}
                </p>
                {t.seriesType && approved.length !== SERIES_TEAMS[t.seriesType as SeriesType] && (
                  <p className="rounded-xl bg-leather/10 px-3 py-2 text-[13px] font-semibold text-leather">This series needs exactly {SERIES_TEAMS[t.seriesType as SeriesType]} approved teams. Now: {approved.length}.</p>
                )}
                <form action={generateFixtures.bind(null, id)}>
                  <button disabled={approved.length < 2 || (!!t.seriesType && approved.length !== SERIES_TEAMS[t.seriesType as SeriesType])} className="btn-primary w-full">
                    <CalendarDays size={17} /> Create fixtures
                  </button>
                </form>
              </>
            ) : (
              <p className="text-[13px] text-steel-500">{t.matches.length} matches scheduled.</p>
            )}
            {t.format === "GROUP_STAGE_KNOCKOUT" && t.matches.length > 0 && (
              <form action={fillPlayoffs.bind(null, id)}>
                <button className="btn-ghost w-full">{plan && Math.max(1, ...t.groups.map((g) => g.round)) < plan.length ? "Make the next round from the tables" : groupStageDone ? "Send qualifiers to playoffs" : "Fill playoffs from current table"}</button>
              </form>
            )}
          </section>
          <AddMatchForm tournamentId={id} teams={approved.map((x) => ({ id: x.id, name: x.name, groupId: x.groupId }))} pools={t.groups.map((g) => ({ id: g.id, name: g.name }))} />
          {plan && (
            <section className="metal-card space-y-1.5 p-4">
              <h2 className="text-[15px] font-bold text-ink">Rounds</h2>
              {planBreakdown(approved.length, plan).lines.map((l) => (
                <p key={l.round} className="text-[13px] text-steel-700">
                  <b className="text-ink">Round {l.round}:</b> {l.teams} teams in {l.pools} pool{l.pools === 1 ? "" : "s"} of {l.perPool}, top {l.advance} go through ({l.through} teams)
                </p>
              ))}
              <p className="text-[13px] text-steel-700">
                <b className="text-ink">Then:</b> knockouts with {planBreakdown(approved.length, plan).knockout} teams
              </p>
              <p className="pt-1 text-[11px] text-steel-500">The next round is made by itself when the last match of a round finishes. You can also press the button above.</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function TeamBadge({ t, small }: { t?: { logoUrl: string | null; primaryColor: string; shortName: string } | null; small?: boolean }) {
  const size = small ? "h-6 w-6 text-[8px]" : "h-9 w-9 text-[10px]";
  if (!t) return <span className={`flex shrink-0 items-center justify-center rounded-full bg-canvas font-bold text-steel-500 ${size}`}>?</span>;
  if (t.logoUrl) return <img src={t.logoUrl} alt="" className={`shrink-0 rounded-full object-cover ${size}`} />;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${size}`} style={{ background: t.primaryColor }}>
      {t.shortName}
    </span>
  );
}
