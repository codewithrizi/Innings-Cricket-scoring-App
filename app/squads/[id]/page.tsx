import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, MapPin, Pencil } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import ShareCode from "@/components/ShareCode";
import CopyLink from "@/components/CopyLink";
import { BOWLING_LABEL, BATTING_LABEL, SPECIALITY_LABEL } from "@/components/RosterEditor";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SquadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true } },
      club: { select: { id: true, name: true } },
      players: { orderBy: { joinedAt: "asc" }, include: { user: { select: { playerCode: true } } } },
      entries: { select: { tournament: { select: { id: true, title: true } } } },
    },
  });
  if (!team) notFound();
  const isCaptain = user?.id === team.ownerId;
  const unlinked = team.players.filter((p) => !p.userId);

  return (
    <div className="pb-8">
      <PageHeader title={team.name} subtitle={`Captain ${team.owner.name ?? ""}`} back="/teams">
        <div className="mt-4 flex items-center gap-3">
          {team.logoUrl ? <img src={team.logoUrl} alt="" className="h-16 w-16 rounded-full object-cover ring-2 ring-white/30" /> : <span className="flex h-16 w-16 items-center justify-center rounded-full text-[18px] font-extrabold text-white ring-2 ring-white/30" style={{ background: team.primaryColor }}>{team.shortName}</span>}
          <div className="text-[13px] text-white/70">
            {team.city && (
              <p className="flex items-center gap-1">
                <MapPin size={12} /> {team.city}
              </p>
            )}
            {team.club && <Link href={`/clubs/${team.club.id}`} className="underline">{team.club.name}</Link>}
            <p>{team.players.length} players</p>
          </div>
        </div>
      </PageHeader>

      <div className="space-y-3 p-4 pb-0">
        <ShareCode label="Team ID — give it to a tournament admin to enter this team" code={team.code} shareText={`Add ${team.name} to your tournament on Innings. Team ID`} />
        {isCaptain && (
          <Link href={`/squads/${id}/edit`} className="btn-primary w-full">
            <Pencil size={17} /> Edit team & players
          </Link>
        )}
      </div>

      {isCaptain && unlinked.length > 0 && (
        <section className="metal-card m-4 mb-0 p-4">
          <p className="text-[15px] font-bold text-ink">Invite players to link their account</p>
          <p className="mt-1 text-[12px] text-steel-500">Linked players keep their stats. Send each player their own link.</p>
          <div className="mt-2 space-y-1">
            {unlinked.map((p) => (
              <CopyLink key={p.id} label={p.displayName} path={`/join-player/${p.inviteToken}`} shareText={`${p.displayName}, join ${team.name} on Innings so your stats are saved`} />
            ))}
          </div>
        </section>
      )}

      <section className="metal-card m-4">
        <h2 className="px-4 pt-4 text-[16px] font-bold text-ink">Squad</h2>
        <ul className="divide-y divide-black/[0.06]">
          {team.players.map((p) => {
            const row = (
              <div className="flex items-center gap-3 px-4 py-3">
                {p.photoUrl ? <img src={p.photoUrl} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="flex h-11 w-11 items-center justify-center rounded-full bg-canvas font-bold text-steel-500">{p.displayName.slice(0, 1)}</span>}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate text-[15px] font-semibold text-ink">
                    {p.displayName}
                    {p.userId === team.ownerId && <span className="text-[11px] font-bold text-amberx-soft">(C)</span>}
                    {p.userId && <BadgeCheck size={14} className="text-pitch" aria-label="Linked account" />}
                  </p>
                  <p className="truncate text-[12px] text-steel-500">
                    {SPECIALITY_LABEL[p.speciality]} · {BATTING_LABEL[p.battingStyle]}
                    {p.bowlingStyle !== "NONE" ? ` · ${BOWLING_LABEL[p.bowlingStyle]}` : ""}
                  </p>
                </div>
              </div>
            );
            return <li key={p.id}>{p.user?.playerCode ? <Link href={`/players/${p.user.playerCode}`}>{row}</Link> : row}</li>;
          })}
        </ul>
      </section>

      {team.entries.length > 0 && (
        <section className="metal-card m-4">
          <h2 className="px-4 pt-4 text-[16px] font-bold text-ink">Tournaments</h2>
          <ul className="divide-y divide-black/[0.06]">
            {team.entries.map(({ tournament }) => (
              <li key={tournament.id}>
                <Link href={`/leagues/${tournament.id}`} className="block px-4 py-3 font-semibold text-link">
                  {tournament.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
