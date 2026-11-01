import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import NewTournamentForm from "@/components/NewTournamentForm";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create tournament" };

export default async function NewLeaguePage({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  const { club } = await searchParams;
  if (!hasDatabase) {
    return (
      <div>
        <PageHeader title="New tournament" />
        <DbNotice />
      </div>
    );
  }
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/leagues/new");
  const host = club ? await prisma.club.findUnique({ where: { id: club }, select: { id: true, name: true, ownerId: true } }) : null;
  const ownClub = host && host.ownerId === user.id ? host : null;
  return (
    <div>
      <PageHeader title="New tournament" subtitle="You'll be the tournament admin" back={ownClub ? `/clubs/${ownClub.id}` : "/leagues"} />
      <NewTournamentForm clubId={ownClub?.id ?? null} clubName={ownClub?.name ?? null} />
    </div>
  );
}
