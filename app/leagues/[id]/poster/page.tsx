import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import PosterStudio from "@/components/PosterStudio";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { canTournamentPoster } from "@/lib/access";
import { BALL_LABEL, pkDate } from "@/lib/poster-dates";
import { slugify } from "@/lib/tokens";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tournament poster" };

export default async function TournamentPosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/leagues/${id}/poster`);
  const t = await prisma.tournament.findUnique({ where: { id }, include: { club: { select: { ...CLUB_STAFF_SELECT, name: true, logoUrl: true } }, _count: { select: { teams: true } } } });
  if (!t) notFound();
  if (!(await canTournamentPoster(user.id, t))) redirect(`/leagues/${id}`);
  const teams = Math.max(t._count.teams, t.targetTeams ?? 0);
  const info = [teams ? `${teams} teams` : null, `${t.oversPerInnings} overs`, BALL_LABEL[t.ballType] ?? null].filter(Boolean).join(" · ");
  return (
    <div>
      <PageHeader title={t.seriesType ? "Series poster" : "Tournament poster"} subtitle={t.title} back={`/leagues/${id}`} />
      <PosterStudio
        input={{
          kind: "tournament",
          fileName: slugify(t.title) || "tournament",
          color: "#0B5B3F",
          logo: t.club?.logoUrl ?? null,
          fields: { title: t.title, subtitle: t.seriesType ? "Series" : "Cricket Tournament", presenter: t.club?.name ?? "", date: pkDate(t.startDate), time: "", venue: [t.venue, t.city].filter(Boolean).join(", "), info, contact: "" },
        }}
      />
    </div>
  );
}
