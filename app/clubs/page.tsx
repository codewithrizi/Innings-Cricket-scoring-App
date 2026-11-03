import Link from "next/link";
import { MapPin, Plus, Search, Shield, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clubs" };

export default async function ClubsPage({ searchParams }: { searchParams: Promise<{ q?: string; mine?: string }> }) {
  const { q = "", mine } = await searchParams;
  const user = await getSessionUser();
  const term = q.trim().slice(0, 60);
  const clubs = hasDatabase
    ? await prisma.club.findMany({
        where: {
          ...(term ? { OR: [{ name: { contains: term, mode: "insensitive" as const } }, { city: { contains: term, mode: "insensitive" as const } }] } : {}),
          ...(mine && user ? { OR: [{ ownerId: user.id }, { members: { some: { userId: user.id } } }] } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, name: true, city: true, logoUrl: true, primaryColor: true, _count: { select: { members: true } } },
      })
    : [];
  return (
    <div>
      <PageHeader
        title="Clubs"
        subtitle="Local cricket clubs"
        action={
          <Link href={user ? "/clubs/new" : "/login?next=/clubs/new"} className="flex items-center gap-1 rounded-full bg-pitch px-3.5 py-2 text-[13px] font-bold text-white">
            <Plus size={16} /> Create
          </Link>
        }
      >
        <form className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2.5">
          <Search size={18} className="text-white/60" />
          <input name="q" defaultValue={term} placeholder="Search clubs or city" className="w-full bg-transparent text-[15px] text-white outline-none placeholder:text-white/50" aria-label="Search clubs" />
        </form>
      </PageHeader>
      {!hasDatabase && <div className="pt-4"><DbNotice /></div>}
      <div className="space-y-2 p-4">
        {user && (
          <div className="mb-2 flex gap-2 text-[13px] font-semibold">
            <Link href="/clubs" className={`rounded-full px-3 py-1.5 ${!mine ? "bg-navy text-white" : "bg-white text-ink"}`}>
              All clubs
            </Link>
            <Link href="/clubs?mine=1" className={`rounded-full px-3 py-1.5 ${mine ? "bg-navy text-white" : "bg-white text-ink"}`}>
              My clubs
            </Link>
            <Link href="/teams" className="rounded-full bg-white px-3 py-1.5 text-ink">
              My tournament teams
            </Link>
          </div>
        )}
        {clubs.map((c) => (
          <Link key={c.id} href={`/clubs/${c.id}`} className="metal-card flex items-center gap-3 p-3.5">
            {c.logoUrl ? (
              <img src={c.logoUrl} alt="" className="h-12 w-12 rounded-full object-cover" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-full text-white" style={{ background: c.primaryColor }}>
                <Shield size={22} />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-ink">{c.name}</p>
              <p className="flex items-center gap-2 text-[12px] text-steel-500">
                <span className="flex items-center gap-1">
                  <MapPin size={11} /> {c.city}
                </span>
                <span className="flex items-center gap-1">
                  <Users size={11} /> {c._count.members}
                </span>
              </p>
            </div>
          </Link>
        ))}
        {hasDatabase && clubs.length === 0 && (
          <div className="metal-card p-6 text-center">
            <p className="font-semibold text-ink">{term ? `No clubs match “${term}”` : "No clubs yet"}</p>
            <p className="mt-1 text-[13px] text-steel-500">Create your club and add players with photos.</p>
          </div>
        )}
      </div>
    </div>
  );
}
