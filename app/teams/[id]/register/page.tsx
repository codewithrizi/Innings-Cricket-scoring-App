import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import TeamRegistrationForm from "@/components/TeamRegistrationForm";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { leadsTeam } from "@/lib/team-leaders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Register team" };

export default async function RegisterTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/teams/${id}/register`);
  const team = await prisma.tournamentTeam.findUnique({
    where: { id },
    include: { tournament: { select: { title: true } }, squad: { where: { userId: null, isActive: true }, orderBy: { joinedAt: "asc" } } },
  });
  if (!team) notFound();
  if (!(await leadsTeam(user.id, team))) redirect(`/teams/${id}`);

  return (
    <div>
      <PageHeader title="Your team" subtitle={team.tournament.title} back={`/teams/${id}`} />
      <TeamRegistrationForm
        teamId={team.id}
        tournamentTitle={team.tournament.title}
        initial={{
          name: team.name,
          shortName: team.shortName,
          color: team.primaryColor,
          logo: team.logoUrl,
          status: team.registrationStatus,
          reviewNote: team.reviewNote,
          players: team.squad.map((p) => ({ key: p.id, id: p.id, name: p.displayName, photo: p.photoUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle })),
        }}
      />
    </div>
  );
}
