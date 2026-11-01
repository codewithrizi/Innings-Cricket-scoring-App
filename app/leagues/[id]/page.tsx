import { notFound } from "next/navigation";
import { CalendarDays, MapPin } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import AddTeamForm from "@/components/AddTeamForm";
import CopyLink from "@/components/CopyLink";
import { generateFixtures } from "@/app/actions";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { computePointsTable, formatNrr, type CompletedMatch } from "@/lib/points-table";

export const dynamic = "force-dynamic";

const STAGE_LABEL: Record<string, string> = {
  FRIENDLY: "Friendly",
  LEAGUE: "League",
  GROUP: "Group",
  ROUND_OF_16: "Round of 16",
  QUARTER_FINAL: "Quarter-finals",
  SEMI_FINAL: "Semi-finals",
  ELIMINATOR: "Eliminator",
  QUALIFIER: "Qualifier",
  THIRD_PLACE: "Third place",
  FINAL: "Final",
};
const KO_ORDER = ["ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"];

export default async function LeagueDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) {
    return (
      <div>
        <PageHeader title="Tournament" />
        <DbNotice />
      </div>
    );
  }
  const user = await getSessionUser();
  const t = await prisma.tournament.findUnique({
    where: { id },
    include: {
      groups: { orderBy: { order: "asc" } },
      teams: { orderBy: { seed: "asc" }, include: { captain: { select: { name: true } }, _count: { select: { squad: true } } } },
      matches: { orderBy: { matchNumber: "asc" }, include: { innings: { orderBy: { number: "asc" } } } },
    },
  });
  if (!t) notFound();

  const isHead = user?.id === t.organizerId;
  const teamName = (tid: string | null) => t.teams.find((x) => x.id === tid)?.name ?? "TBD";
  const teamShort = (tid: string | null) => t.teams.find((x) => x.id === tid)?.shortName ?? "TBD";
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";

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
          const teams = t.teams.filter((x) => x.groupId === g.id);
          const ids = new Set(teams.map((x) => x.id));
          return { name: g.name, rows: computePointsTable(teams, completed.filter((m) => ids.has(m.homeTeamId)), pts) };
        })
      : t.format !== "KNOCKOUT"
        ? [{ name: "Standings", rows: computePointsTable(t.teams, completed, pts) }]
        : [];

  const koMatches = t.matches.filter((m) => KO_ORDER.includes(m.stage));
  const leagueMatches = t.matches.filter((m) => !KO_ORDER.includes(m.stage));
  const advancing = t.format === "GROUP_STAGE_KNOCKOUT" ? t.teamsAdvancingPerGroup : 0;

  return (
    <div className="pb-8">
      <PageHeader title={t.title} subtitle={t.format.replace(/_/g, " ").toLowerCase()} />
      <div className="muted -mt-1 flex flex-wrap gap-x-4 gap-y-1 px-4 text-[13px]">
        <span className="flex items-center gap-1">
          <MapPin size={12} /> {t.city}
          {t.venue ? ` · ${t.venue}` : ""}
        </span>
        <span>
          {t.oversPerInnings} overs · {t.ballType.replace("_", " ").toLowerCase()} ball
        </span>
        {t.maxOversPerBowler && <span>Max {t.maxOversPerBowler} ov/bowler</span>}
      </div>

      {/* Points tables */}
      {tables.map((tbl) => (
        <section key={tbl.name} className="metal-card mx-4 mt-5 overflow-hidden">
          <div className="px-4 pt-4">
            <span className="label">{tbl.name}</span>
          </div>
          <table className="mt-2 w-full text-[13px] tabular">
            <thead className="text-[10px] uppercase tracking-wider text-steel-500">
              <tr>
                <th className="py-2 pl-4 text-left font-semibold">Team</th>
                <th className="text-right font-semibold">P</th>
                <th className="text-right font-semibold">W</th>
                <th className="text-right font-semibold">L</th>
                <th className="text-right font-semibold">T/NR</th>
                <th className="text-right font-semibold">NRR</th>
                <th className="pr-4 text-right font-semibold">Pts</th>
              </tr>
            </thead>
            <tbody>
              {tbl.rows.map((r, i) => (
                <tr key={r.teamId} className={`border-t border-black/[0.08] ${advancing && i < advancing ? "bg-pitch/[0.06]" : ""}`}>
                  <td className="py-2.5 pl-4">
                    <span className="mr-2 text-steel-500">{i + 1}</span>
                    {r.name}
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
                    No teams yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      ))}

      {/* Knockout visualiser */}
      {koMatches.length > 0 && (
        <section className="mt-6">
          <h2 className="px-4 text-[19px] font-semibold">Knockouts</h2>
          <div className="no-scrollbar mt-3 flex gap-4 overflow-x-auto px-4 pb-2">
            {KO_ORDER.filter((s) => koMatches.some((m) => m.stage === s)).map((stage) => (
              <div key={stage} className="flex w-[180px] shrink-0 flex-col justify-around gap-3">
                <span className="label">{STAGE_LABEL[stage]}</span>
                {koMatches
                  .filter((m) => m.stage === stage)
                  .map((m) => (
                    <div key={m.id} className={`metal-card p-3 ${stage === "FINAL" ? "ring-1 ring-amberx/40" : ""}`}>
                      <span className="text-[10px] font-bold text-steel-500">{m.bracketSlot}</span>
                      {[m.homeTeamId, m.awayTeamId].map((tid, idx) => (
                        <div key={idx} className={`mt-1 flex justify-between text-[13px] ${m.winnerTeamId && m.winnerTeamId === tid ? "font-semibold text-pitch" : "text-steel-300"}`}>
                          <span className="truncate">{tid ? teamName(tid) : "TBD"}</span>
                        </div>
                      ))}
                      {m.sharedPoints && <span className="mt-1 block text-[10px] text-amberx">Shared (washout)</span>}
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Fixtures */}
      {leagueMatches.length > 0 && (
        <section className="mt-6 px-4">
          <h2 className="text-[19px] font-semibold">Fixtures</h2>
          <ul className="mt-3 space-y-2">
            {leagueMatches.map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-2xl border border-black/[0.08] bg-black/[0.03] px-4 py-3 text-[14px]">
                <span className="text-steel-500">#{m.matchNumber}</span>
                <span className="flex-1 px-3 font-medium">
                  {teamShort(m.homeTeamId)} <span className="text-steel-500">vs</span> {teamShort(m.awayTeamId)}
                </span>
                <span className="text-[11px] text-steel-500">{m.resultSummary ?? (m.stage === "GROUP" ? t.groups.find((g) => g.id === m.groupId)?.name : m.status.toLowerCase())}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Teams & delegation */}
      <section className="mt-6 px-4">
        <h2 className="text-[19px] font-semibold">Teams</h2>
        <ul className="mt-3 space-y-3">
          {t.teams.map((tm) => (
            <li key={tm.id} className="metal-card p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl text-[12px] font-bold text-black" style={{ background: tm.primaryColor }}>
                  {tm.shortName}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{tm.name}</p>
                  <p className="text-[12px] text-steel-500">
                    {tm.captain?.name ? `Captain: ${tm.captain.name}` : "Captain not claimed"} · {tm._count.squad} players
                  </p>
                </div>
              </div>
              {isHead && !tm.captainId && <CopyLink label="Captain invite link" path={`/claim-team/${tm.captainInviteToken}`} base={base} shareText={`You're invited to captain ${tm.name} in ${t.title} on Innings`} />}
            </li>
          ))}
        </ul>
        {isHead && (
          <>
            <AddTeamForm tournamentId={t.id} />
            {t.matches.length === 0 && t.teams.length >= 2 && (
              <form action={generateFixtures.bind(null, t.id)} className="mt-3">
                <button className="btn-ghost w-full">
                  <CalendarDays size={16} /> Generate fixtures
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
