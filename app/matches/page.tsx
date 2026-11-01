import Link from "next/link";
import { Plus } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import RecentMatches from "@/components/RecentMatches";
import LiveMatchCard from "@/components/LiveMatchCard";
import AutoRefresh from "@/components/AutoRefresh";
import { getLiveFeed, myTournamentIds } from "@/lib/feed";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Matches" };

export default async function MatchesPage() {
  const user = await getSessionUser();
  const feed = await getLiveFeed({ completedHours: 72, take: 60, myTournamentIds: user ? await myTournamentIds(user.id) : [] });
  return (
    <div>
      <AutoRefresh every={15000} />
      <PageHeader
        title="Matches"
        subtitle="Live and recent on Innings"
        action={
          <Link href="/score" className="flex items-center gap-1 rounded-full bg-pitch px-3.5 py-2 text-[13px] font-bold text-white">
            <Plus size={16} /> New
          </Link>
        }
      />
      <div className="space-y-5 p-4">
        {feed.map((g) => (
          <section key={g.key}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-steel-500">{g.title}</h2>
              {g.href && (
                <Link href={g.href} className="text-[12px] font-semibold text-link">
                  Points table
                </Link>
              )}
            </div>
            <div className="space-y-2">
              {g.matches.map((m) => (
                <LiveMatchCard key={m.id} m={m} />
              ))}
            </div>
          </section>
        ))}
        <section>
          <h2 className="mb-2 text-[13px] font-bold text-steel-500">My scored matches</h2>
          <RecentMatches manage />
        </section>
      </div>
    </div>
  );
}
