import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import CopyLink from "@/components/CopyLink";
import GuestPlayerForm from "@/components/GuestPlayerForm";
import { toggleSquadLink } from "@/app/actions";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";

const SPEC: Record<string, string> = { BATTER: "Batter", BOWLER: "Bowler", ALL_ROUNDER: "All-rounder", WICKET_KEEPER: "Wicket-keeper" };

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  const team = await prisma.tournamentTeam.findUnique({
    where: { id },
    include: { tournament: { select: { title: true, organizerId: true } }, squad: { where: { isActive: true }, orderBy: [{ role: "asc" }, { joinedAt: "asc" }] } },
  });
  if (!team) notFound();
  const isCaptain = user?.id === team.captainId;
  const canManage = isCaptain || user?.id === team.tournament.organizerId;

  return (
    <div className="pb-8">
      <PageHeader title={team.name} subtitle={team.tournament.title} />
      {isCaptain && (
        <section className="px-4">
          <CopyLink label="Squad join link — share on WhatsApp" path={`/join-squad/${team.squadJoinToken}`} shareText={`Join ${team.name} on Innings`} />
          <form action={toggleSquadLink.bind(null, team.id)} className="mt-2">
            <button className="w-full rounded-xl bg-black/[0.04] py-2 text-[12px] text-steel-300">{team.squadJoinOpen ? "Close squad link" : "Re-open squad link"}</button>
          </form>
        </section>
      )}
      <section className="mt-5 px-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[19px] font-semibold">Squad</h2>
          <span className="text-[13px] text-steel-500">{team.squad.length} players</span>
        </div>
        <ul className="metal-card mt-3 divide-y divide-black/[0.06]">
          {team.squad.map((p) => (
            <li key={p.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-[15px] font-medium">
                  {p.displayName}
                  {p.role === "TEAM_CAPTAIN" && <span className="ml-1.5 text-[11px] font-bold text-amberx">(C)</span>}
                  {p.speciality === "WICKET_KEEPER" && <span className="ml-1 text-[11px] font-bold text-pitch">(WK)</span>}
                </p>
                <p className="text-[12px] text-steel-500">
                  {SPEC[p.speciality]}
                  {p.isGuest ? " · guest" : ""}
                </p>
              </div>
            </li>
          ))}
          {team.squad.length === 0 && <li className="px-4 py-6 text-center text-[13px] text-steel-500">No players yet</li>}
        </ul>
        {canManage && <GuestPlayerForm teamId={team.id} />}
      </section>
    </div>
  );
}
