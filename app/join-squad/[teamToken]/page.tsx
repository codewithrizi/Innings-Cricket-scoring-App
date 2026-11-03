import Link from "next/link";
import { UserPlus } from "lucide-react";
import DbNotice from "@/components/DbNotice";
import { joinSquad } from "@/app/actions";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Join squad" };

export default async function JoinSquadPage({ params }: { params: Promise<{ teamToken: string }> }) {
  const { teamToken } = await params;
  if (!hasDatabase) return <DbNotice />;
  const team = await prisma.tournamentTeam.findUnique({ where: { squadJoinToken: teamToken }, include: { tournament: { select: { title: true } }, _count: { select: { squad: true } } } });
  if (!team || !team.squadJoinOpen) {
    return (
      <div className="px-5 pt-20 text-center">
        <p className="text-lg font-semibold">Squad link closed</p>
        <p className="muted mt-2 text-[14px]">Ask your captain for a fresh link.</p>
      </div>
    );
  }
  const user = await getSessionUser();
  const profile = user ? await prisma.user.findUnique({ where: { id: user.id }, select: { playingRole: true, battingStyle: true } }) : null;
  const needsProfile = !!user && (!profile?.playingRole || !profile?.battingStyle);
  const already = user ? await prisma.teamSquadMember.findFirst({ where: { teamId: team.id, userId: user.id, isActive: true } }) : null;

  return (
    <div className="px-5 pt-14 text-center">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl text-[20px] font-bold text-black shadow-metal" style={{ background: team.primaryColor }}>
        {team.shortName}
      </span>
      <p className="label mt-6">Squad invitation</p>
      <h1 className="mt-1 text-[28px] font-bold tracking-tight">{team.name}</h1>
      <p className="muted mt-1">
        {team.tournament.title} · {team._count.squad} players
      </p>
      {already ? (
        <Link href={`/teams/${team.id}`} className="btn-ghost mt-8 w-full">
          You&apos;re in the squad — view team
        </Link>
      ) : needsProfile ? (
        <Link href={`/account/profile?welcome=1&next=${encodeURIComponent(`/join-squad/${teamToken}`)}`} className="btn-primary mt-8 w-full">
          Set your role, batting and bowling
        </Link>
      ) : user ? (
        <form action={joinSquad.bind(null, teamToken)} className="mt-8">
          <button className="btn-primary w-full">
            <UserPlus size={18} /> Join squad
          </button>
        </form>
      ) : (
        <Link href={`/login?next=/join-squad/${teamToken}`} className="btn-primary mt-8 w-full">
          Sign in to join
        </Link>
      )}
    </div>
  );
}
