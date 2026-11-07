import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import CertificateStudio, { type CertPreset } from "@/components/CertificateStudio";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { featureOn } from "@/lib/feature-flags";
import { canTournamentPoster } from "@/lib/access";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { tournamentAwards } from "@/lib/awards";

export const dynamic = "force-dynamic";
export const metadata = { title: "Certificates" };

export default async function CertificatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  if (!(await featureOn("certificates"))) notFound();
  const me = await getSessionUser();
  if (!me) redirect(`/login?next=/leagues/${id}/certificates`);
  const t = await prisma.tournament.findUnique({
    where: { id },
    select: { id: true, title: true, seriesType: true, endDate: true, organizerId: true, organizer: { select: { name: true } }, club: { select: { ...CLUB_STAFF_SELECT, name: true, logoUrl: true } } },
  });
  if (!t) notFound();
  if (!(await canTournamentPoster(me.id, t))) redirect(`/leagues/${id}`);

  const final = await prisma.match.findFirst({ where: { tournamentId: id, stage: "FINAL", status: "COMPLETED", winnerTeamId: { not: null } }, select: { winnerTeamId: true, homeTeam: { select: { id: true, name: true } }, awayTeam: { select: { id: true, name: true } } } });
  const winner = final ? [final.homeTeam, final.awayTeam].find((x) => x?.id === final.winnerTeamId) : null;
  const runner = final ? [final.homeTeam, final.awayTeam].find((x) => x && x.id !== final.winnerTeamId) : null;
  const rows = await prisma.liveMatch.findMany({ where: { tournamentId: id, status: "COMPLETED" }, select: { id: true, status: true, setup: true, events: true }, take: 400 });
  const aw = tournamentAwards(rows);
  const kind = t.seriesType ? "Series" : "Tournament";

  const presets: CertPreset[] = [
    { id: "winner", label: "Winners", award: "Winners", name: winner?.name ?? "", line: `for winning the ${t.title}` },
    { id: "runner", label: "Runners-up", award: "Runners-up", name: runner?.name ?? "", line: `for finishing second in the ${t.title}` },
    { id: "player", label: `Player of the ${kind}`, award: `Player of the ${kind}`, name: aw.player?.name ?? "", line: aw.player ? `${aw.player.team} · ${aw.player.line}` : "for outstanding all-round performance" },
    { id: "batter", label: "Best batter", award: "Best batter", name: aw.batter?.name ?? "", line: aw.batter ? `${aw.batter.team} · ${aw.batter.line}` : "for the most runs" },
    { id: "bowler", label: "Best bowler", award: "Best bowler", name: aw.bowler?.name ?? "", line: aw.bowler ? `${aw.bowler.team} · ${aw.bowler.line}` : "for the most wickets" },
  ];
  const date = (t.endDate ?? new Date()).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="pb-10">
      <PageHeader title="Certificates" subtitle={t.title} back={`/leagues/${id}`} />
      <div className="p-4">
        <p className="mb-3 text-[13px] text-steel-500">Names are filled in from results and stats. Change anything before sharing.</p>
        <CertificateStudio presets={presets} event={t.title} date={date} signName={t.organizer.name ?? ""} logo={t.club?.logoUrl ?? null} fileBase={t.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30)} />
      </div>
    </div>
  );
}
