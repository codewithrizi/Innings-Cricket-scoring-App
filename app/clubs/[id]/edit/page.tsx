import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import ClubForm from "@/components/ClubForm";
import { clubHas } from "@/lib/club-roles";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function EditClubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/clubs/${id}/edit`);
  const club = await prisma.club.findUnique({ where: { id }, include: { members: { where: { userId: { not: null }, NOT: { permissions: { isEmpty: true } } }, select: { userId: true, permissions: true } } } });
  if (!club) notFound();
  if (!clubHas(club, user.id, "EDIT_CLUB")) redirect(`/clubs/${id}`);
  return (
    <div>
      <PageHeader title="Edit club" subtitle={club.name} back={`/clubs/${id}`} />
      <ClubForm
        clubId={club.id}
        initial={{
          name: club.name,
          city: club.city,
          year: club.establishedYear ? String(club.establishedYear) : "",
          balls: club.ballTypes,
          about: club.about ?? "",
          color: club.primaryColor,
          logo: club.logoUrl,
        }}
      />
    </div>
  );
}
