import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { adminOf } from "@/lib/tournament-admin";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageIcon, Pencil } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import CopyLink from "@/components/CopyLink";
import RosterList from "@/components/RosterList";
import ReviewPanel from "@/components/ReviewPanel";
import ScoringAccess from "@/components/ScoringAccess";
import SquadManager from "@/components/SquadManager";
import { secureToken } from "@/lib/tokens";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { canEntryPoster } from "@/lib/access";

export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; cls: string }> = {
  INVITED: { label: "Captain invited", cls: "bg-black/[0.06] text-steel-500" },
  DRAFT: { label: "Captain building team", cls: "bg-black/[0.06] text-steel-500" },
  SUBMITTED: { label: "Waiting for approval", cls: "bg-[#E8F1FF] text-link" },
  APPROVED: { label: "Approved", cls: "bg-pitch/10 text-pitch-deep" },
  REJECTED: { label: "Changes requested", cls: "bg-leather/10 text-leather" },
};

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  const team = await prisma.tournamentTeam.findUnique({
    where: { id },
    include: {
      tournament: { select: { id: true, title: true, organizerId: true, club: { select: CLUB_STAFF_SELECT } } },
      captain: { select: { name: true } },
      squad: { where: { isActive: true }, orderBy: [{ role: "asc" }, { joinedAt: "asc" }] },
    },
  });
  if (!team) notFound();
  const isCaptain = user?.id === team.captainId;
  // Vice-captain manages the squad alongside the captain (but cannot pick the vice-captain)
  const isViceCaptain = !!user && team.squad.some((p) => p.userId === user.id && p.role === "VICE_CAPTAIN");
  const leads = isCaptain || isViceCaptain;
  const canPoster = await canEntryPoster(user?.id, team.id);
  const isHead = adminOf(user?.id, team.tournament);
  const st = STATUS[team.registrationStatus];
  // Captain / admin: make sure every player who hasn't joined has a personal link
  if (leads || isHead) {
    const missing = team.squad.filter((p) => !p.userId && !p.inviteToken);
    if (missing.length) {
      await Promise.all(missing.map((p) => prisma.teamSquadMember.update({ where: { id: p.id }, data: { inviteToken: secureToken(12) } }).then((r) => (p.inviteToken = r.inviteToken)).catch(() => undefined)));
    }
  }

  return (
    <div className="pb-8">
      <PageHeader title={team.name} subtitle={team.tournament.title} back={`/leagues/${team.tournament.id}`}>
        <div className="mt-4 flex items-center gap-3">
          {team.logoUrl ? (
            <img src={team.logoUrl} alt="" className="h-16 w-16 rounded-full object-cover ring-2 ring-white/30" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-full text-[18px] font-extrabold text-white ring-2 ring-white/30" style={{ background: team.primaryColor }}>
              {team.shortName}
            </span>
          )}
          <div>
            <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${st.cls}`}>{st.label}</span>
            <p className="mt-1.5 text-[13px] text-white/70">Captain: {team.captain?.name ?? "not claimed yet"}</p>
          </div>
        </div>
      </PageHeader>

      {leads && (
        <div className="p-4 pb-0">
          <Link href={`/teams/${id}/register`} className="btn-primary w-full">
            <Pencil size={17} /> {team.registrationStatus === "DRAFT" || team.registrationStatus === "INVITED" ? "Build your team" : "Edit team"}
          </Link>
          {team.registrationStatus === "REJECTED" && team.reviewNote && <p className="mt-2 rounded-xl bg-leather/10 px-4 py-3 text-[14px] text-leather">Admin note: {team.reviewNote}</p>}
        </div>
      )}

      {canPoster && team.squad.length > 0 && (
        <div className="px-4 pt-4">
          <Link href={`/teams/${id}/poster`} className="btn-ghost w-full">
            <ImageIcon size={17} /> Squad poster
          </Link>
        </div>
      )}

      {isHead && team.registrationStatus === "SUBMITTED" && (
        <section className="metal-card m-4 mb-0 p-4">
          <p className="mb-3 text-[15px] font-bold text-ink">Review this team</p>
          <ReviewPanel teamId={team.id} />
        </section>
      )}

      {isHead && !team.captainId && (
        <div className="px-4 pt-4">
          <CopyLink label="Captain invite link" path={`/claim-team/${team.captainInviteToken}`} shareText={`You're invited to captain ${team.name} in ${team.tournament.title} on Innings`} />
        </div>
      )}

      {(leads || isHead) && team.squad.length > 0 && (
        <SquadManager
          canPickViceCaptain={isCaptain || isHead}
          teamId={team.id}
          teamName={team.name}
          rows={team.squad.map((p) => ({ id: p.id, name: p.displayName, photo: p.photoUrl, linked: !!p.userId, role: p.role, invite: p.inviteToken }))}
        />
      )}

      {(leads || isHead) && team.registrationStatus === "APPROVED" && (
        <ScoringAccess
          teamId={team.id}
          squadCanScore={team.squadCanScore}
          players={team.squad.map((p) => ({ id: p.id, name: p.displayName, photoUrl: p.photoUrl, hasAccount: !!p.userId, canScore: p.canScore, canStream: p.canStream, isCaptain: !!p.userId && (p.userId === team.captainId || p.role === "VICE_CAPTAIN") }))}
        />
      )}

      <section className="metal-card m-4">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-[16px] font-bold text-ink">Squad</h2>
          <span className="text-[13px] text-steel-500">{team.squad.length} players</span>
        </div>
        <RosterList
          players={team.squad.map((p) => ({ id: p.id, name: p.displayName, photoUrl: p.photoUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, tag: [p.role === "TEAM_CAPTAIN" ? "(C)" : p.role === "VICE_CAPTAIN" ? "(VC)" : null, p.speciality === "WICKET_KEEPER" ? "(WK)" : null, p.userId && (p.canScore || team.squadCanScore) && p.role === "PLAYER" ? "Scorer" : null].filter(Boolean).join(" ") || null }))}
        />
      </section>
    </div>
  );
}
