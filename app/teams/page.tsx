import Link from "next/link";
import { Shield, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Teams" };

export default async function TeamsPage() {
  if (!hasDatabase) {
    return (
      <div>
        <PageHeader title="Teams" subtitle="Your squads" />
        <DbNotice />
      </div>
    );
  }
  const user = await getSessionUser();
  if (!user) {
    return (
      <div>
        <PageHeader title="Teams" subtitle="Your squads" />
        <div className="metal-card mx-4 p-6 text-center">
          <Users size={28} className="mx-auto text-steel-500" />
          <p className="mt-3 font-semibold">Sign in to see your teams</p>
          <p className="muted mt-1 text-[13px]">Captains manage squads; players see every team they&apos;ve joined.</p>
          <Link href="/login?next=/teams" className="btn-primary mt-4">
            Sign in
          </Link>
        </div>
      </div>
    );
  }
  const memberships = await prisma.teamSquadMember.findMany({
    where: { userId: user.id, isActive: true },
    include: { team: { include: { tournament: { select: { title: true, city: true } }, _count: { select: { squad: true } } } } },
    orderBy: { joinedAt: "desc" },
  });
  return (
    <div>
      <PageHeader title="Teams" subtitle="Your squads" />
      <ul className="space-y-3 px-4">
        {memberships.map((m) => (
          <li key={m.id}>
            <Link href={`/teams/${m.teamId}`} className="metal-card flex items-center gap-3 p-4 active:scale-[0.99]">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl text-[12px] font-bold text-black" style={{ background: m.team.primaryColor }}>
                {m.team.shortName}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{m.team.name}</p>
                <p className="muted truncate text-[12px]">
                  {m.team.tournament.title} · {m.team._count.squad} players
                </p>
              </div>
              {m.role === "TEAM_CAPTAIN" && (
                <span className="flex items-center gap-1 rounded-full bg-amberx/15 px-2 py-0.5 text-[10px] font-bold text-amberx">
                  <Shield size={11} /> CAPTAIN
                </span>
              )}
            </Link>
          </li>
        ))}
        {memberships.length === 0 && (
          <li className="rounded-3xl border border-dashed border-white/10 p-8 text-center">
            <p className="font-medium">No teams yet</p>
            <p className="muted mt-1 text-[13px]">Open a captain invite or squad link shared by your organizer.</p>
          </li>
        )}
      </ul>
    </div>
  );
}
