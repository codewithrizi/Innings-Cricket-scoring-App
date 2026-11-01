import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Pencil, Shield } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import RosterList from "@/components/RosterList";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ClubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  const club = await prisma.club.findUnique({ where: { id }, include: { owner: { select: { name: true } }, members: { orderBy: { joinedAt: "asc" } } } });
  if (!club) notFound();
  const isOwner = user?.id === club.ownerId;
  return (
    <div className="pb-8">
      <PageHeader title={club.name} subtitle={club.city} back="/clubs">
        <div className="mt-4 flex items-center gap-3">
          {club.logoUrl ? (
            <img src={club.logoUrl} alt="" className="h-16 w-16 rounded-full object-cover ring-2 ring-white/30" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-full text-white ring-2 ring-white/30" style={{ background: club.primaryColor }}>
              <Shield size={28} />
            </span>
          )}
          <div className="text-[13px] text-white/70">
            <p className="flex items-center gap-1">
              <MapPin size={12} /> {club.city}
            </p>
            <p>Run by {club.owner.name ?? "club owner"}</p>
          </div>
        </div>
      </PageHeader>
      {club.about && <p className="px-4 pt-4 text-[14px] text-ink-2">{club.about}</p>}
      {isOwner && (
        <div className="px-4 pt-4">
          <Link href={`/clubs/${id}/edit`} className="btn-primary w-full">
            <Pencil size={17} /> Edit club & players
          </Link>
        </div>
      )}
      <section className="metal-card m-4">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-[16px] font-bold text-ink">Players</h2>
          <span className="text-[13px] text-steel-500">{club.members.length}</span>
        </div>
        <RosterList players={club.members.map((p) => ({ id: p.id, name: p.displayName, photoUrl: p.photoUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, tag: p.role === "OWNER" ? "(C)" : null }))} />
      </section>
    </div>
  );
}
