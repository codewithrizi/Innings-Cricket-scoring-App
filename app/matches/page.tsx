import Link from "next/link";
import { Plus } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import RecentMatches from "@/components/RecentMatches";

export const metadata = { title: "Matches" };

export default function MatchesPage() {
  return (
    <div>
      <PageHeader
        title="Matches"
        subtitle="Live & recent"
        action={
          <Link href="/score" className="flex items-center gap-1 rounded-full bg-pitch px-3.5 py-2 text-[13px] font-semibold text-black">
            <Plus size={16} /> New
          </Link>
        }
      />
      <div className="px-4">
        <RecentMatches manage />
      </div>
    </div>
  );
}
