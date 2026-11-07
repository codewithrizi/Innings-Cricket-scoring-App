import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import NewTournamentForm from "@/components/NewTournamentForm";
import QuickTournament from "@/components/QuickTournament";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create tournament" };

export default async function NewLeaguePage({ searchParams }: { searchParams: Promise<{ club?: string; type?: string; mode?: string }> }) {
  const { club, type, mode } = await searchParams;
  const series = type === "series";
  if (!hasDatabase) {
    return (
      <div>
        <PageHeader title="New tournament" />
        <DbNotice />
      </div>
    );
  }
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/leagues/new${series ? "?type=series" : ""}`)}`);
  const clubs = await prisma.club.findMany({ where: { OR: [{ ownerId: user.id }, { members: { some: { userId: user.id, permissions: { has: "TOURNAMENTS" } } } }] }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, city: true } });
  const picked = club && clubs.some((c) => c.id === club) ? club : null;
  return (
    <div>
      <PageHeader title={series ? "New series" : "New tournament"} subtitle={series ? "Played under your club" : "You'll be the tournament admin"} back={picked ? `/clubs/${picked}${series ? "#series" : ""}` : "/leagues"} />
      {mode === "advanced" ? (
        <NewTournamentForm clubs={clubs} defaultClubId={picked} kind={series ? "series" : "tournament"} />
      ) : (
        <QuickTournament clubs={clubs} defaultClubId={picked} kind={series ? "series" : "tournament"} />
      )}
    </div>
  );
}
