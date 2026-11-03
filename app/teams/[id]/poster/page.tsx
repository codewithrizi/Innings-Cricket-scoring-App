import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import SquadPoster from "@/components/SquadPoster";
import { slugify } from "@/lib/tokens";
import { prisma } from "@/lib/prisma";
import { hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Squad poster" };

const ORDER: Record<string, number> = { TEAM_CAPTAIN: 0, VICE_CAPTAIN: 1 };

export default async function TeamPosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const team = await prisma.tournamentTeam.findUnique({
    where: { id },
    include: { tournament: { select: { title: true, city: true } }, squad: { where: { isActive: true }, orderBy: { joinedAt: "asc" }, include: { user: { select: { photoUrl: true, image: true } } } } },
  });
  if (!team) notFound();
  const players = [...team.squad]
    .sort((a, b) => (ORDER[a.role] ?? 9) - (ORDER[b.role] ?? 9))
    .map((p) => {
      const captain = p.role === "TEAM_CAPTAIN" || (!!p.userId && p.userId === team.captainId);
      const tag = [captain ? "C" : p.role === "VICE_CAPTAIN" ? "VC" : null, p.speciality === "WICKET_KEEPER" ? "WK" : null].filter(Boolean).join(", ") || null;
      return { name: p.displayName, tag, captain, photo: p.user?.photoUrl ?? p.user?.image ?? p.photoUrl ?? null };
    });
  return (
    <div>
      <PageHeader title="Squad poster" subtitle={team.name} back={`/teams/${id}`} />
      <SquadPoster fileName={slugify(team.name) || "squad"} input={{ team: team.name, short: team.shortName, color: team.primaryColor, event: team.tournament.title, city: team.tournament.city, logo: team.logoUrl, players }} />
    </div>
  );
}
