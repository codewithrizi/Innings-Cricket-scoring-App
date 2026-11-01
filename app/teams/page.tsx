import Link from "next/link";
import { Plus, Shield, Trophy, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "My teams" };

export default async function TeamsPage() {
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) {
    return (
      <div>
        <PageHeader title="My teams" />
        <div className="metal-card m-4 p-6 text-center">
          <Users size={28} className="mx-auto text-steel-500" />
          <p className="mt-3 font-semibold text-ink">Sign in to create and manage teams</p>
          <Link href="/login?next=/teams" className="btn-primary mt-4">
            Sign in
          </Link>
        </div>
      </div>
    );
  }
  const [teams, entries] = await Promise.all([
    prisma.team.findMany({
      where: { OR: [{ ownerId: user.id }, { players: { some: { userId: user.id } } }] },
      orderBy: { updatedAt: "desc" },
      select: { id: true, code: true, name: true, shortName: true, logoUrl: true, primaryColor: true, ownerId: true, _count: { select: { players: true } } },
    }),
    prisma.tournamentTeam.findMany({
      where: { OR: [{ captainId: user.id }, { squad: { some: { userId: user.id } } }] },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, shortName: true, logoUrl: true, primaryColor: true, registrationStatus: true, tournament: { select: { title: true } } },
    }),
  ]);
  return (
    <div>
      <PageHeader
        title="My teams"
        action={
          <Link href="/squads/new" className="flex items-center gap-1 rounded-full bg-pitch px-3.5 py-2 text-[13px] font-bold text-white">
            <Plus size={16} /> Create team
          </Link>
        }
      />
      <div className="space-y-5 p-4">
        <section>
          <h2 className="mb-2 text-[13px] font-bold text-steel-500">Teams</h2>
          <div className="space-y-2">
            {teams.map((t) => (
              <Link key={t.id} href={`/squads/${t.id}`} className="metal-card flex items-center gap-3 p-3.5">
                {t.logoUrl ? <img src={t.logoUrl} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="flex h-11 w-11 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: t.primaryColor }}>{t.shortName}</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{t.name}</p>
                  <p className="text-[12px] text-steel-500">
                    {t.code} · {t._count.players} players
                  </p>
                </div>
                {t.ownerId === user.id && (
                  <span className="flex items-center gap-1 rounded-full bg-amberx/15 px-2 py-0.5 text-[10px] font-bold text-amberx-soft">
                    <Shield size={11} /> CAPTAIN
                  </span>
                )}
              </Link>
            ))}
            {teams.length === 0 && (
              <Link href="/squads/new" className="metal-card block p-5 text-center">
                <p className="font-semibold text-ink">Create your first team</p>
                <p className="mt-1 text-[13px] text-steel-500">You get a Team ID to share with tournament admins.</p>
              </Link>
            )}
          </div>
        </section>
        {entries.length > 0 && (
          <section>
            <h2 className="mb-2 text-[13px] font-bold text-steel-500">In tournaments</h2>
            <div className="space-y-2">
              {entries.map((e) => (
                <Link key={e.id} href={`/teams/${e.id}`} className="metal-card flex items-center gap-3 p-3.5">
                  {e.logoUrl ? <img src={e.logoUrl} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="flex h-11 w-11 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: e.primaryColor }}>{e.shortName}</span>}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{e.name}</p>
                    <p className="flex items-center gap-1 truncate text-[12px] text-steel-500">
                      <Trophy size={11} /> {e.tournament.title} · {e.registrationStatus.toLowerCase()}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
