import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import PlayerStats from "@/components/PlayerStats";
import BadgeGrid from "@/components/BadgeGrid";
import MissionsCard from "@/components/MissionsCard";
import RecordsCard from "@/components/RecordsCard";
import BallTypeCard from "@/components/BallTypeCard";
import { ballTypeStatsFor } from "@/lib/ball-type-stats-db";
import { recordsFor } from "@/lib/records-db";
import { careerNumbers } from "@/lib/badges-db";
import { featureOn } from "@/lib/feature-flags";
import DbNotice from "@/components/DbNotice";
import PlayerCard from "@/components/PlayerCard";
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
    select: { id: true, playerCode: true, name: true, city: true, photoUrl: true, photoCutUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true, stats: true, teamPlayers: { select: { team: { select: { id: true, name: true, shortName: true, primaryColor: true, logoUrl: true } } } } },
  });
  if (!u) notFound();
  const [badgesOn, missionsOn] = await Promise.all([featureOn("badges"), featureOn("missions")]);
  const careerAll = badgesOn || missionsOn ? (await careerNumbers([u.id]).catch(() => null))?.get(u.id) : null;
  const career = badgesOn ? careerAll : null;
  const records = (await featureOn("records")) ? await recordsFor(u.id).catch(() => null) : null;
  const ballStats = await ballTypeStatsFor(u.id).catch(() => null);
  return (
    <div className="pb-8">
      <PageHeader title={u.name ?? "Player"} subtitle={displayPlayerId(u.playerCode)} back="/search" />
      <div className="px-4 pt-4">
        <PlayerCard p={{ ...u, teams: u.teamPlayers.length }} link={false} />
      </div>
      <section className="metal-card m-4">
        <h2 className="px-4 py-3 text-[16px] font-bold text-ink">Full career</h2>
        <PlayerStats s={u.stats} />
      </section>
      {records && <RecordsCard r={records} />}
      {ballStats && <BallTypeCard s={ballStats} />}
      {missionsOn && careerAll && (
        <MissionsCard
          c={careerAll}
          player={{ name: u.name ?? "Player", photo: u.photoUrl ?? u.image ?? null, cut: u.photoCutUrl ?? null, team: u.teamPlayers[0] ? { name: u.teamPlayers[0].team.name, shortName: u.teamPlayers[0].team.shortName, color: u.teamPlayers[0].team.primaryColor ?? "#006A4E", logo: u.teamPlayers[0].team.logoUrl } : null }}
        />
      )}
      {career && <BadgeGrid c={career} />}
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
