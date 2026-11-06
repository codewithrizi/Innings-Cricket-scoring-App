import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import PosterStudio, { type StudioTeam } from "@/components/PosterStudio";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { canTournamentPoster } from "@/lib/access";
import { matchName } from "@/lib/stages";
import { BALL_LABEL, pkDate, pkTime } from "@/lib/poster-dates";
import { slugify } from "@/lib/tokens";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Match poster" };

const teamSelect = {
  name: true,
  shortName: true,
  primaryColor: true,
  logoUrl: true,
  captain: { select: { photoUrl: true, image: true, photoCutUrl: true } },
  squad: { where: { role: "TEAM_CAPTAIN" as const, isActive: true }, take: 1, select: { photoUrl: true, photoCutUrl: true, user: { select: { photoUrl: true, image: true, photoCutUrl: true } } } },
};

export default async function MatchPosterPage({ params }: { params: Promise<{ id: string; matchId: string }> }) {
  const { id, matchId } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/leagues/${id}/fixtures/${matchId}/poster`);
  const m = await prisma.match.findUnique({
    where: { id: matchId },
    include: { tournament: { select: { id: true, title: true, city: true, venue: true, ballType: true, organizerId: true, club: { select: CLUB_STAFF_SELECT } } }, homeTeam: { select: teamSelect }, awayTeam: { select: teamSelect } },
  });
  if (!m || !m.tournament || m.tournament.id !== id || !m.homeTeam || !m.awayTeam) notFound();
  if (!(await canTournamentPoster(user.id, m.tournament))) redirect(`/leagues/${id}`);
  const side = (t: NonNullable<typeof m.homeTeam>): StudioTeam => {
    const c = t.squad[0];
    return { name: t.name, short: t.shortName, color: t.primaryColor, logo: t.logoUrl, captainPhoto: c?.user?.photoUrl ?? c?.user?.image ?? c?.photoUrl ?? t.captain?.photoUrl ?? t.captain?.image ?? null, captainCut: c ? (c.user ? c.user.photoCutUrl : c.photoCutUrl) : t.captain?.photoCutUrl ?? null };
  };
  const knockout = !["LEAGUE", "GROUP", "FRIENDLY"].includes(m.stage);
  const headline = knockout ? matchName(m.stage, m.bracketSlot) : m.matchNumber ? `Match ${m.matchNumber}` : "Match day";
  return (
    <div>
      <PageHeader title="Match poster" subtitle={`${m.homeTeam.name} vs ${m.awayTeam.name}`} back={`/leagues/${id}`} />
      <PosterStudio
        input={{
          kind: "match",
          fileName: slugify(`${m.homeTeam.shortName}-vs-${m.awayTeam.shortName}`) || "match",
          color: m.homeTeam.primaryColor,
          logo: null,
          teams: [side(m.homeTeam), side(m.awayTeam)],
          fields: { title: m.tournament.title, subtitle: headline, presenter: "", date: pkDate(m.scheduledAt), time: pkTime(m.scheduledAt), venue: [m.venue ?? m.tournament.venue, m.tournament.city].filter(Boolean).join(", "), info: `${m.oversPerInnings} overs · ${BALL_LABEL[m.tournament.ballType] ?? ""}`, contact: "" },
        }}
      />
    </div>
  );
}
