import { isLegacyCode } from "@/lib/username";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Search, UserRound } from "lucide-react";
import RecentMatches from "@/components/RecentMatches";
import BallIcon, { BALLS } from "@/components/BallIcon";
import LiveMatchCard from "@/components/LiveMatchCard";
import AutoRefresh from "@/components/AutoRefresh";
import { getLiveFeed, getUpcoming, myTournamentIds, type FeedGroup } from "@/lib/feed";
import UpcomingCard from "@/components/UpcomingCard";
import WelcomeTour from "@/components/WelcomeTour";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import EmptyState from "@/components/EmptyState";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  // Profile and "my tournaments" load together; the feeds follow as soon as tournaments are known
  const profileP = user && hasDatabase ? prisma.user.findUnique({ where: { id: user.id }, select: { playingRole: true, playerCode: true, name: true, photoUrl: true, image: true } }).catch(() => null) : null;
  const mineIds = user ? await myTournamentIds(user.id).catch(() => []) : [];
  const [feed, upcoming, profile] = await Promise.all([getLiveFeed({ myTournamentIds: mineIds }), getUpcoming({ myTournamentIds: mineIds }), profileP]);
  const firstName = (profile?.name ?? user?.name ?? "").trim().split(/\s+/)[0] || null;
  const photo = profile?.photoUrl ?? profile?.image ?? null;
  // Same groups, split into what's on now and what finished (last 24 hours)
  const pick = (keep: (s: string) => boolean): FeedGroup[] => feed.map((g) => ({ ...g, matches: g.matches.filter((m) => keep(m.status)) })).filter((g) => g.matches.length > 0);
  const live = pick((s) => s !== "COMPLETED");
  const finished = pick((s) => s === "COMPLETED");
  const liveCount = live.reduce((n, g) => n + g.matches.length, 0);
  const groups = (list: FeedGroup[]) => (
    <div className="space-y-4">
      {list.map((g) => (
        <div key={g.key}>
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-2 text-[13px] font-bold text-steel-500">
              {g.title}
              {g.mine && <span className="rounded-full bg-pitch/10 px-2 py-0.5 text-[10px] font-bold text-pitch-deep">Your tournament</span>}
            </span>
            {g.href && (
              <Link href={g.href} className="flex items-center text-[12px] font-semibold text-link">
                Table <ChevronRight size={14} />
              </Link>
            )}
          </div>
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {g.matches.map((m) => (
              <div key={m.id} className="w-[86%] shrink-0 snap-start">
                <LiveMatchCard m={m} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div>
      <AutoRefresh every={15000} />
      <WelcomeTour />
      <header className="navy-band px-4 pb-4 pt-4">
        <div className="flex items-center gap-3">
          <Link href={user ? "/account" : "/login"} aria-label={user ? "Your profile" : "Sign in"} className="flex min-w-0 flex-1 items-center gap-3">
            {photo ? (
              <img src={photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-white/40" />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 ring-2 ring-white/30">
                {firstName ? <span className="text-[17px] font-bold">{firstName.slice(0, 1).toUpperCase()}</span> : <UserRound size={20} />}
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-[18px] font-bold leading-tight">{firstName ? `Hey, ${firstName}` : "Hey there"}</span>
              <span className="block truncate text-[13px] text-white/65">{user ? "Ready for today's game?" : "Sign in to save your stats"}</span>
            </span>
          </Link>
          <span className="flex shrink-0 items-center gap-2">
            <span className="display text-[22px] font-extrabold leading-none">Innings</span>
            <Image src="/logo.png" alt="Innings" width={36} height={36} priority className="rounded-[10px]" />
          </span>
        </div>
        <form action="/search" className="mt-3.5 flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2.5">
          <Search size={18} className="text-white/60" />
          <input name="q" placeholder="Search teams, tournaments, clubs" className="w-full bg-transparent text-[15px] text-white outline-none placeholder:text-white/50" aria-label="Search" />
        </form>
      </header>

      {user && profile && (!profile.playingRole || isLegacyCode(profile.playerCode) || !profile.playerCode) && (
        <Link href="/account/profile?welcome=1" className="mx-4 mt-4 flex items-center justify-between rounded-xl bg-[#FFF4DC] px-4 py-3 text-[14px] font-semibold text-amberx-soft">
          {!profile.playingRole ? "Set up your player profile to save your stats" : "Choose your username. It becomes your Player ID"} <ChevronRight size={18} />
        </Link>
      )}

      {/* 1. Live now */}
      <section className="px-4 pt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-ink">
            {liveCount > 0 && <span className="h-2 w-2 animate-livepulse rounded-full bg-leather" />}
            Live
            {liveCount > 0 && <span className="rounded-full bg-leather px-2 py-0.5 text-[11px] font-bold text-white">{liveCount}</span>}
          </h2>
          <Link href="/matches" className="text-[13px] font-semibold text-link">
            All matches
          </Link>
        </div>
        {live.length === 0 ? (
          <EmptyState icon="🏏" title="No live matches right now" text="Start one now and everyone can follow it ball by ball." action={{ href: "/score", label: "Start a match" }} />
        ) : (
          groups(live)
        )}
      </section>

      {/* 2. Upcoming */}
      {upcoming.length > 0 && (
        <section className="px-4 pt-6">
          <h2 className="mb-2.5 flex items-center gap-2 text-[18px] font-bold text-ink">
            Upcoming
            <span className="rounded-full bg-pitch/15 px-2 py-0.5 text-[11px] font-bold text-pitch-deep">{upcoming.length}</span>
          </h2>
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {upcoming.map((m) => (
              <div key={m.id} className="w-[72%] shrink-0 snap-start">
                <UpcomingCard m={m} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Finished (last 24 hours) */}
      {finished.length > 0 && (
        <section className="px-4 pt-6">
          <h2 className="mb-2.5 text-[18px] font-bold text-ink">Finished</h2>
          {groups(finished)}
        </section>
      )}

      <section className="px-4 pt-6">
        <div className="metal-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold text-ink">Start a match</h2>
            <span className="text-[12px] text-steel-500">Pick your ball</span>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {BALLS.map((b) => (
              <Link key={b.kind} href={`/score?ball=${b.kind}`} className="flex flex-col items-center gap-1 rounded-xl border border-black/[0.08] bg-canvas py-2.5 active:scale-95">
                <BallIcon kind={b.kind} size={38} />
                <span className="text-[11px] font-semibold text-ink-2">{b.name.replace(" ball", "")}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pt-6">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-ink">My scored matches</h2>
          <Link href="/matches" className="text-[13px] font-semibold text-link">
            See all
          </Link>
        </div>
        <RecentMatches limit={3} />
      </section>
    </div>
  );
}
