import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Play } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import FixtureAdmin from "@/components/FixtureAdmin";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { isTournamentAdmin } from "@/lib/tournament-admin";
import { matchName, typeOf } from "@/lib/stages";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit match" };

/** datetime-local value in Pakistan time */
function localValue(d: Date | null): string {
  if (!d) return "";
  const t = new Date(d.getTime() + 5 * 3600_000);
  return t.toISOString().slice(0, 16);
}

export default async function EditFixturePage({ params }: { params: Promise<{ id: string; matchId: string }> }) {
  const { id, matchId } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/leagues/${id}/fixtures/${matchId}/edit`);
  if (!(await isTournamentAdmin(user.id, id))) redirect(`/leagues/${id}`);
  const m = await prisma.match.findUnique({ where: { id: matchId }, include: { homeTeam: { select: { name: true, shortName: true } }, awayTeam: { select: { name: true, shortName: true } } } });
  if (!m || m.tournamentId !== id) notFound();
  const [teams, live, pools] = await Promise.all([
    prisma.tournamentTeam.findMany({ where: { tournamentId: id, registrationStatus: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.liveMatch.findUnique({ where: { fixtureId: matchId }, select: { id: true, status: true } }),
    prisma.tournamentGroup.findMany({ where: { tournamentId: id }, orderBy: { order: "asc" }, select: { id: true, name: true } }),
  ]);
  const started = !!live || m.status === "COMPLETED";
  return (
    <div>
      <PageHeader title={`${matchName(m.stage, m.bracketSlot) || `Match ${m.matchNumber ?? ""}`}: ${m.homeTeam?.shortName ?? "TBD"} vs ${m.awayTeam?.shortName ?? "TBD"}`} subtitle="Admin: edit or reset" back={`/leagues/${id}`} />
      {live && (
        <div className="px-4 pt-4">
          <Link href={`/match/${live.id}/takeover`} className="btn-ghost w-full">
            <Play size={16} /> {live.status === "COMPLETED" ? "Correct the score on my phone" : "Score or fix this match on my phone"}
          </Link>
        </div>
      )}
      <FixtureAdmin
        matchId={m.id}
        started={started}
        scheduledAt={localValue(m.scheduledAt)}
        venue={m.venue ?? ""}
        overs={m.oversPerInnings}
        homeTeamId={m.homeTeamId ?? ""}
        awayTeamId={m.awayTeamId ?? ""}
        teams={teams}
        matchType={typeOf(m.stage, m.bracketSlot)}
        groupId={m.groupId ?? ""}
        pools={pools}
      />
    </div>
  );
}
