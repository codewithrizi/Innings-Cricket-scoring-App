import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import ClubForm from "@/components/ClubForm";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function EditClubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/clubs/${id}/edit`);
  const club = await prisma.club.findUnique({ where: { id }, include: { members: { orderBy: { joinedAt: "asc" } } } });
  if (!club) notFound();
  if (club.ownerId !== user.id) redirect(`/clubs/${id}`);
  return (
    <div>
      <PageHeader title="Edit club" subtitle={club.name} back={`/clubs/${id}`} />
      <ClubForm
        clubId={club.id}
        initial={{
          name: club.name,
          city: club.city,
          about: club.about ?? "",
          color: club.primaryColor,
          logo: club.logoUrl,
          players: club.members.map((p) => ({ key: p.id, id: p.id, name: p.displayName, photo: p.photoUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle })),
        }}
      />
    </div>
  );
}
