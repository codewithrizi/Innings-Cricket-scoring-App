import Link from "next/link";
import { Shield } from "lucide-react";
import DbNotice from "@/components/DbNotice";
import { claimTeam } from "@/app/actions";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Claim team" };

export default async function ClaimTeamPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!hasDatabase) return <DbNotice />;
  const team = await prisma.tournamentTeam.findUnique({ where: { captainInviteToken: token }, include: { tournament: { select: { title: true, city: true } } } });
  if (!team) return <Invalid text="This captain invite link is invalid or has expired." />;
  const user = await getSessionUser();
  const taken = team.captainId && team.captainId !== user?.id;

  return (
    <div className="px-5 pt-14 text-center">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl text-[20px] font-bold text-black shadow-metal" style={{ background: team.primaryColor }}>
        {team.shortName}
      </span>
      <p className="label mt-6">Captain invitation</p>
      <h1 className="mt-1 text-[28px] font-bold tracking-tight">{team.name}</h1>
      <p className="muted mt-1">
        {team.tournament.title} · {team.tournament.city}
      </p>
      {taken ? (
        <p className="mt-8 rounded-2xl bg-black/[0.04] p-4 text-[14px] text-steel-300">This team has already been claimed by its captain.</p>
      ) : user ? (
        <form action={claimTeam.bind(null, token)} className="mt-8">
          <button className="btn-primary w-full">
            <Shield size={18} /> Become team captain
          </button>
        </form>
      ) : (
        <Link href={`/login?next=/claim-team/${token}`} className="btn-primary mt-8 w-full">
          Sign in to claim this team
        </Link>
      )}
    </div>
  );
}

function Invalid({ text }: { text: string }) {
  return (
    <div className="px-5 pt-20 text-center">
      <p className="text-lg font-semibold">Link not valid</p>
      <p className="muted mt-2 text-[14px]">{text}</p>
    </div>
  );
}
