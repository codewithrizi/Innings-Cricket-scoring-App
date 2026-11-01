import Link from "next/link";
import { UserPlus } from "lucide-react";
import DbNotice from "@/components/DbNotice";
import { joinPlayer } from "@/app/player-actions";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Join team" };

export default async function JoinPlayerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!hasDatabase) return <DbNotice />;
  const row = await prisma.teamPlayer.findUnique({ where: { inviteToken: token }, include: { team: { select: { name: true, shortName: true, primaryColor: true, logoUrl: true } } } });
  const user = await getSessionUser();
  if (!row) {
    return (
      <div className="px-5 pt-20 text-center">
        <p className="text-lg font-semibold text-ink">Invite link not valid</p>
        <p className="mt-2 text-[14px] text-steel-500">Ask your captain to send it again.</p>
      </div>
    );
  }
  const taken = row.userId && row.userId !== user?.id;
  return (
    <div className="px-5 pt-14 text-center">
      {row.team.logoUrl ? <img src={row.team.logoUrl} alt="" className="mx-auto h-20 w-20 rounded-full object-cover" /> : <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full text-[20px] font-bold text-white" style={{ background: row.team.primaryColor }}>{row.team.shortName}</span>}
      <p className="mt-6 text-[13px] font-semibold text-steel-500">You&apos;re invited to</p>
      <h1 className="text-[26px] font-bold text-ink">{row.team.name}</h1>
      <p className="mt-1 text-[14px] text-steel-500">as {row.displayName}. Joining links your account so your runs and wickets are saved.</p>
      {taken ? (
        <p className="mt-8 rounded-xl bg-canvas p-4 text-[14px] text-steel-500">This spot is already linked to another player.</p>
      ) : user ? (
        <form action={joinPlayer.bind(null, token)} className="mt-8">
          <button className="btn-primary w-full">
            <UserPlus size={18} /> Join {row.team.name}
          </button>
        </form>
      ) : (
        <Link href={`/login?next=/join-player/${token}`} className="btn-primary mt-8 w-full">
          Sign in to join
        </Link>
      )}
    </div>
  );
}
