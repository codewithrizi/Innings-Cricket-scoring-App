import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import SquadForm from "@/components/SquadForm";
import { prisma } from "@/lib/prisma";
import { ensurePlayerCode } from "@/lib/profile";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create team" };

export default async function NewSquadPage({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  const { club } = await searchParams;
  if (!hasDatabase) return <DbNotice />;
  const s = await getSessionUser();
  if (!s) redirect("/login?next=/squads/new");
  const code = await ensurePlayerCode(s.id);
  const me = await prisma.user.findUnique({ where: { id: s.id }, select: { name: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
  return (
    <div>
      <PageHeader title="Create team" subtitle="You'll be the captain" back="/teams" />
      <SquadForm
        teamId={null}
        initial={{
          name: "",
          shortName: "",
          city: "",
          color: "#12A150",
          logo: null,
          clubId: club ?? null,
          // The captain is added automatically as a linked player.
          players: [{ key: "me", userId: s.id, code, name: me?.name ?? "Captain", photo: me?.photoUrl ?? me?.image ?? null, speciality: me?.playingRole ?? "ALL_ROUNDER", battingStyle: me?.battingStyle ?? "RIGHT_HAND", bowlingStyle: me?.bowlingStyle ?? "NONE" }],
        }}
      />
    </div>
  );
}
