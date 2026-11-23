import { notFound, redirect } from "next/navigation";
import { canEntryPoster } from "@/lib/access";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import SquadPoster from "@/components/SquadPoster";
import { slugify } from "@/lib/tokens";
import { SPECIALITY_LABEL } from "@/lib/player-labels";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { adminOf } from "@/lib/tournament-admin";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";

export const dynamic = "force-dynamic";
export const metadata = { title: "Squad poster" };

const ORDER: Record<string, number> = { TEAM_CAPTAIN: 0, VICE_CAPTAIN: 1 };

export default async function TeamPosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const team = await prisma.tournamentTeam.findUnique({
    where: { id },
    include: { tournament: { select: { title: true, city: true, organizerId: true, club: { select: CLUB_STAFF_SELECT } } }, squad: { where: { isActive: true }, orderBy: { joinedAt: "asc" }, include: { user: { select: { photoUrl: true, image: true, photoCutUrl: true } } } } },
  });
  if (!team) notFound();
  const me = await getSessionUser();
  if (!me) redirect(`/login?next=/teams/${id}/poster`);
  if (!(await canEntryPoster(me.id, team.id))) redirect(`/teams/${id}`);
  const canSave = !!me && (me.id === team.captainId || team.squad.some((p) => p.userId === me.id && p.role === "VICE_CAPTAIN") || adminOf(me.id, team.tournament));
  const players = [...team.squad]
    .sort((a, b) => (ORDER[a.role] ?? 9) - (ORDER[b.role] ?? 9))
    .map((p) => {
      const captain = p.role === "TEAM_CAPTAIN" || (!!p.userId && p.userId === team.captainId);
      const tag = [captain ? "C" : p.role === "VICE_CAPTAIN" ? "VC" : null, p.speciality === "WICKET_KEEPER" ? "WK" : null].filter(Boolean).join(", ") || null;
      return p.user
        ? { name: p.displayName, tag, captain, role: SPECIALITY_LABEL[p.speciality], photo: p.user.photoUrl ?? p.user.image ?? p.photoUrl ?? null, cut: p.user.photoCutUrl }
        : { name: p.displayName, tag, captain, role: SPECIALITY_LABEL[p.speciality], photo: p.photoUrl, cut: p.photoCutUrl, rowId: p.id, saveable: canSave };
    });
  return (
    <div>
      <PageHeader title="Squad poster" subtitle={team.name} back={`/teams/${id}`} />
      <SquadPoster saveTo={canSave ? { kind: "event", id } : undefined} fileName={slugify(team.name) || "squad"} input={{ team: team.name, short: team.shortName, color: team.primaryColor, event: team.tournament.title, city: team.tournament.city, logo: team.logoUrl, players }} />
    </div>
  );
}
