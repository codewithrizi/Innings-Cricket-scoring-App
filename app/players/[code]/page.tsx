import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import PlayerStats from "@/components/PlayerStats";
import DbNotice from "@/components/DbNotice";
import { BATTING_LABEL, BOWLING_LABEL, SPECIALITY_LABEL } from "@/components/RosterEditor";
import { prisma, hasDatabase } from "@/lib/prisma";
import { displayPlayerId, playerIdKeys } from "@/lib/username";

export const dynamic = "force-dynamic";

export default async function PlayerPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  if (!hasDatabase) return <DbNotice />;
  const keys = playerIdKeys(decodeURIComponent(raw));
  if (keys.length === 0) notFound();
  const u = await prisma.user.findFirst({
    where: { playerCode: { in: keys } },
    select: { playerCode: true, name: true, city: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true, stats: true, teamPlayers: { select: { team: { select: { id: true, name: true, shortName: true, primaryColor: true, logoUrl: true } } } } },
  });
  if (!u) notFound();
  const photo = u.photoUrl ?? u.image;
  return (
    <div className="pb-8">
      <PageHeader title={u.name ?? "Player"} subtitle={displayPlayerId(u.playerCode)} back="/">
        <div className="mt-4 flex items-center gap-4">
          {photo ? <img src={photo} alt="" className="h-20 w-20 rounded-full object-cover ring-2 ring-white/30" /> : <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-[28px] font-bold">{(u.name ?? "P").slice(0, 1)}</span>}
          <div className="text-[14px] text-white/80">
            <p className="font-semibold text-white">{u.playingRole ? SPECIALITY_LABEL[u.playingRole] : "Player"}</p>
            {u.battingStyle && <p>{BATTING_LABEL[u.battingStyle]}</p>}
            {u.bowlingStyle && u.bowlingStyle !== "NONE" && <p>{BOWLING_LABEL[u.bowlingStyle]}</p>}
            {u.city && <p className="text-white/60">{u.city}</p>}
          </div>
        </div>
      </PageHeader>
      <section className="metal-card m-4">
        <h2 className="px-4 py-3 text-[16px] font-bold text-ink">Career</h2>
        <PlayerStats s={u.stats} />
      </section>
      {u.teamPlayers.length > 0 && (
        <section className="metal-card m-4">
          <h2 className="px-4 pt-3 text-[16px] font-bold text-ink">Teams</h2>
          <ul className="divide-y divide-black/[0.06]">
            {u.teamPlayers.map(({ team }) => (
              <li key={team.id}>
                <Link href={`/squads/${team.id}`} className="flex items-center gap-3 px-4 py-3">
                  {team.logoUrl ? <img src={team.logoUrl} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: team.primaryColor }}>{team.shortName}</span>}
                  <span className="font-semibold text-ink">{team.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
