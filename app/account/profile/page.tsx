import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import ProfileForm from "@/components/ProfileForm";
import DbNotice from "@/components/DbNotice";
import { prisma } from "@/lib/prisma";
import { isLegacyCode } from "@/lib/username";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Player profile" };

export default async function ProfileEditPage({ searchParams }: { searchParams: Promise<{ welcome?: string; next?: string }> }) {
  const { welcome, next } = await searchParams;
  if (!hasDatabase) return <DbNotice />;
  const s = await getSessionUser();
  if (!s) redirect("/login?next=/account/profile");
  const u = await prisma.user.findUnique({ where: { id: s.id }, select: { playerCode: true, name: true, city: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
  return (
    <div>
      <PageHeader title="Player profile" back="/account" />
      <ProfileForm
        welcome={!!welcome}
        next={next ?? null}
        initial={{
          username: u?.playerCode && !isLegacyCode(u.playerCode) ? u.playerCode : "",
          name: u?.name ?? "",
          city: u?.city ?? "",
          photo: u?.photoUrl ?? u?.image ?? null,
          playingRole: u?.playingRole ?? "ALL_ROUNDER",
          battingStyle: u?.battingStyle ?? "RIGHT_HAND",
          bowlingStyle: u?.bowlingStyle ?? "NONE",
        }}
      />
    </div>
  );
}
