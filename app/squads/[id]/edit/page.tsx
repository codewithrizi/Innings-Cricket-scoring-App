import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import SquadForm from "@/components/SquadForm";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function EditSquadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const s = await getSessionUser();
  if (!s) redirect(`/login?next=/squads/${id}/edit`);
  const team = await prisma.team.findUnique({ where: { id }, include: { players: { orderBy: { joinedAt: "asc" }, include: { user: { select: { playerCode: true } } } } } });
  if (!team) notFound();
  if (team.ownerId !== s.id) redirect(`/squads/${id}`);
  return (
    <div>
      <PageHeader title="Edit team" subtitle={team.name} back={`/squads/${id}`} />
      <SquadForm
        teamId={team.id}
        invites={Object.fromEntries(team.players.filter((p) => !p.userId).map((p) => [p.id, p.inviteToken]))}
        initial={{
          name: team.name,
          shortName: team.shortName,
          city: team.city ?? "",
          color: team.primaryColor,
          logo: team.logoUrl,
          clubId: team.clubId,
          players: team.players.map((p) => ({ key: p.id, id: p.id, userId: p.userId, code: p.user?.playerCode ?? null, name: p.displayName, photo: p.photoUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle })),
        }}
      />
    </div>
  );
}
