import Link from "next/link";
import { UserPlus } from "lucide-react";
import DbNotice from "@/components/DbNotice";
import { claimSquadSpot } from "@/app/actions";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Join team" };

/** Personal player link: sign in (or create an account) and you join the team straight away. */
export default async function ClaimSquadSpotPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!hasDatabase) return <DbNotice />;
  const spot = await prisma.teamSquadMember.findUnique({ where: { inviteToken: token }, select: { displayName: true, userId: true, team: { select: { id: true, name: true, shortName: true, primaryColor: true, logoUrl: true, tournament: { select: { title: true } } } } } });
  if (!spot) {
    return (
      <div className="px-5 pt-20 text-center">
        <p className="text-lg font-semibold">This player link is not valid</p>
        <p className="muted mt-2 text-[14px]">It may have been used already. Ask your captain for a new link.</p>
      </div>
    );
  }
  const user = await getSessionUser();
  const profile = user ? await prisma.user.findUnique({ where: { id: user.id }, select: { playingRole: true, battingStyle: true } }) : null;
  const needsProfile = !!user && (!profile?.playingRole || !profile?.battingStyle);
  const t = spot.team;
  return (
    <div className="px-5 pt-14 text-center">
      {t.logoUrl ? (
        <img src={t.logoUrl} alt="" className="mx-auto h-20 w-20 rounded-3xl object-cover shadow-metal" />
      ) : (
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl text-[20px] font-bold text-white shadow-metal" style={{ background: t.primaryColor }}>
          {t.shortName}
        </span>
      )}
      <p className="label mt-6">Team invitation</p>
      <h1 className="mt-1 text-[28px] font-bold tracking-tight">{t.name}</h1>
      <p className="muted mt-1">{t.tournament.title}</p>
      <p className="mt-4 text-[15px] text-ink">
        Your captain added you as <b>{spot.displayName}</b>.
      </p>
      {needsProfile ? (
        <>
          <Link href={`/account/profile?welcome=1&next=${encodeURIComponent(`/join-squad/p/${token}`)}`} className="btn-primary mt-8 w-full">
            Set your role, batting and bowling
          </Link>
          <p className="mt-3 text-[12px] text-steel-500">Takes 20 seconds. Then you come back here and join.</p>
        </>
      ) : user ? (
        <form action={claimSquadSpot.bind(null, token)} className="mt-8">
          <button className="btn-primary w-full">
            <UserPlus size={18} /> Join {t.name}
          </button>
          <p className="mt-3 text-[12px] text-steel-500">Your role, batting and bowling come from your profile.</p>
        </form>
      ) : (
        <>
          <Link href={`/login?next=/join-squad/p/${token}`} className="btn-primary mt-8 w-full">
            Sign in or create an account
          </Link>
          <p className="mt-3 text-[12px] text-steel-500">After you sign in you come back here and join with one tap.</p>
        </>
      )}
    </div>
  );
}
