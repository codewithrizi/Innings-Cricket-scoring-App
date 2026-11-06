import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import FormatPoster from "@/components/FormatPoster";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { canTournamentPoster } from "@/lib/access";
import { tournamentFormat } from "@/lib/format-data";
import { slugify } from "@/lib/tokens";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Format poster" };

export default async function FormatPosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const t = await prisma.tournament.findUnique({ where: { id }, select: { status: true, title: true, organizerId: true, club: { select: CLUB_STAFF_SELECT } } });
  if (!t) notFound();
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/leagues/${id}/format`);
  if (!(await canTournamentPoster(user.id, t))) redirect(`/leagues/${id}`);
  const input = await tournamentFormat(id);
  if (!input) notFound();
  return (
    <div>
      <PageHeader title="Format poster" subtitle={t.title} back={`/leagues/${id}`} />
      <FormatPoster tournamentId={id} input={input} fileName={slugify(t.title) || "tournament"} />
    </div>
  );
}
