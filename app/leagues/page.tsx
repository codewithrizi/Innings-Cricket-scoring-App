import Link from "next/link";
import { MapPin, Plus, Trophy } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import EmptyState from "@/components/EmptyState";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leagues" };

const FORMAT_LABEL: Record<string, string> = {
  FRIENDLY_SERIES: "Series",
  SINGLE_ROUND_ROBIN: "Round robin",
  DOUBLE_ROUND_ROBIN: "Double round robin",
  KNOCKOUT: "Knockout",
  GROUP_STAGE_KNOCKOUT: "Groups + playoffs",
};

export default async function LeaguesPage({ searchParams }: { searchParams: Promise<{ mine?: string }> }) {
  const { mine } = await searchParams;
  const user = await getSessionUser();
  let tournaments: { id: string; title: string; city: string; format: string; oversPerInnings: number; status: string; _count: { teams: number } }[] = [];
  let failed = !hasDatabase;
  if (hasDatabase) {
    try {
      tournaments = await prisma.tournament.findMany({
        // Series live inside their club, not in the tournaments list
        // Drafts show only to their organiser
        where: {
          seriesType: null,
          AND: [
            mine && user ? { OR: [{ organizerId: user.id }, { teams: { some: { captainId: user.id } } }] } : {},
            { OR: [{ status: { not: "DRAFT" } }, ...(user ? [{ organizerId: user.id }] : [])] },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, title: true, city: true, format: true, oversPerInnings: true, status: true, _count: { select: { teams: true } } },
      });
    } catch {
      failed = true;
    }
  }

  return (
    <div>
      <PageHeader
        title="Leagues"
        subtitle="Tournaments"
        action={
          <Link href={user ? "/leagues/new" : "/login?next=/leagues/new"} className="flex items-center gap-1 rounded-full bg-pitch px-3.5 py-2 text-[13px] font-semibold text-black">
            <Plus size={16} /> Create
          </Link>
        }
      />
      {failed && <DbNotice />}
      <ul className="space-y-3 p-4">
        {tournaments.map((t) => (
          <li key={t.id}>
            <Link href={`/leagues/${t.id}`} className="metal-card flex items-center gap-4 p-4 active:scale-[0.99]">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-amberx/25 to-amberx/5 text-amberx">
                <Trophy size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold">{t.title}</p>
                <p className="muted flex items-center gap-1 text-[12px]">
                  <MapPin size={11} /> {t.city} · {FORMAT_LABEL[t.format]} · {t.oversPerInnings} ov · {t._count.teams} teams
                </p>
              </div>
              <span className="rounded-full bg-black/[0.04] px-2 py-0.5 text-[10px] font-bold uppercase text-steel-300">{t.status}</span>
            </Link>
          </li>
        ))}
        {!failed && tournaments.length === 0 && (
          <li>
            <EmptyState icon="🏆" title="No tournaments yet" text="Pick a ready format, add the teams, and the fixtures, table and posters are made for you." action={{ href: "/leagues/new", label: "Create a tournament" }} second={{ href: "/leagues/new?type=series", label: "Or create a series" }} />
          </li>
        )}
      </ul>
    </div>
  );
}
