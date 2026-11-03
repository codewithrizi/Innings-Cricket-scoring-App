import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import SquadPoster from "@/components/SquadPoster";
import { slugify } from "@/lib/tokens";
import { prisma } from "@/lib/prisma";
import { hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Squad poster" };

export default async function SquadPosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const team = await prisma.team.findUnique({
    where: { id },
    include: { club: { select: { name: true } }, players: { orderBy: { joinedAt: "asc" }, include: { user: { select: { photoUrl: true, image: true } } } } },
  });
  if (!team) notFound();
  const players = team.players
    .map((p) => {
      const captain = !!p.userId && p.userId === team.ownerId;
      const tag = [captain ? "C" : null, p.speciality === "WICKET_KEEPER" ? "WK" : null].filter(Boolean).join(", ") || null;
      return { name: p.displayName, tag, captain, photo: p.user?.photoUrl ?? p.user?.image ?? p.photoUrl ?? null };
    })
    .sort((a, b) => Number(b.captain) - Number(a.captain));
  return (
    <div>
      <PageHeader title="Squad poster" subtitle={team.name} back={`/squads/${id}`} />
      <SquadPoster fileName={slugify(team.name) || "squad"} input={{ team: team.name, short: team.shortName, color: team.primaryColor, event: team.club?.name ?? null, city: team.city, logo: team.logoUrl, players }} />
    </div>
  );
}
