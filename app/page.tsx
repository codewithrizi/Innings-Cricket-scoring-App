import { isLegacyCode } from "@/lib/username";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Radio, Search, Trophy, UserRound } from "lucide-react";
import BallIcon, { BALLS } from "@/components/BallIcon";
import WelcomeTour from "@/components/WelcomeTour";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { formatOvers } from "@/lib/scoring-engine";

export const dynamic = "force-dynamic";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-canvas px-2 py-2.5 text-center">
      <div className="text-[20px] font-extrabold tabular leading-tight text-ink">{value}</div>
      <div className="mt-0.5 text-[11px] font-semibold text-steel-500">{label}</div>
    </div>
  );
}

/**
 * Home is the player's own space: who they are, their numbers, and one tap to start scoring.
 * Matches (live, upcoming, finished, scored on this phone) live in the Matches tab.
 */
export default async function HomePage() {
  const user = await getSessionUser();
  const profile =
    user && hasDatabase
      ? await prisma.user
          .findUnique({ where: { id: user.id }, select: { playingRole: true, playerCode: true, name: true, photoUrl: true, image: true, stats: true } })
          .catch(() => null)
      : null;
  const firstName = (profile?.name ?? user?.name ?? "").trim().split(/\s+/)[0] || null;
  const photo = profile?.photoUrl ?? profile?.image ?? null;
  const s = profile?.stats ?? null;
  const strikeRate = s && s.ballsFaced > 0 ? ((s.runs / s.ballsFaced) * 100).toFixed(1) : "–";
  const economy = s && s.ballsBowled > 0 ? ((s.runsConceded * 6) / s.ballsBowled).toFixed(2) : "–";
  const best = s && s.bestWickets > 0 ? `${s.bestWickets}/${s.bestRuns}` : "–";

  return (
    <div>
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

      {/* 1. Quick match */}
      <section className="px-4 pt-4">
        <div className="metal-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold text-ink">Quick match</h2>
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
          <Link href="/score" className="btn-primary mt-3 w-full">
            Start a match
          </Link>
        </div>
      </section>

      {/* 2. My stats */}
      <section className="px-4 pt-6">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-ink">My stats</h2>
          {user && (
            <Link href="/account" className="flex items-center text-[13px] font-semibold text-link">
              Full profile <ChevronRight size={15} />
            </Link>
          )}
        </div>
        {!user ? (
          <div className="metal-card p-4 text-center">
            <p className="text-[15px] font-semibold text-ink">Your runs and wickets, saved forever</p>
            <p className="mt-1 text-[13px] text-steel-500">Sign in and every match you play adds to your career stats.</p>
            <Link href="/login" className="btn-primary mt-3 w-full">
              Sign in
            </Link>
          </div>
        ) : !s || s.matches === 0 ? (
          <div className="metal-card p-4 text-center">
            <p className="text-[15px] font-semibold text-ink">No matches yet</p>
            <p className="mt-1 text-[13px] text-steel-500">Play your first match and your stats show up here.</p>
          </div>
        ) : (
          <div className="metal-card space-y-4 p-4">
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Matches" value={s.matches} />
              <Stat label="Wins" value={s.wins} />
              <Stat label="Catches" value={s.catches} />
            </div>
            <div>
              <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-steel-500">Batting</p>
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Runs" value={s.runs} />
                <Stat label="High score" value={s.highScore} />
                <Stat label="Strike rate" value={strikeRate} />
                <Stat label="4s" value={s.fours} />
                <Stat label="6s" value={s.sixes} />
                <Stat label="50s / 100s" value={`${s.fifties}/${s.hundreds}`} />
              </div>
            </div>
            <div>
              <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-steel-500">Bowling</p>
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Wickets" value={s.wickets} />
                <Stat label="Best" value={best} />
                <Stat label="Economy" value={economy} />
                <Stat label="Overs" value={formatOvers(s.ballsBowled)} />
                <Stat label="Maidens" value={s.maidens} />
                <Stat label="Runs given" value={s.runsConceded} />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. Shortcuts: matches and tournaments have their own tabs */}
      <section className="grid grid-cols-2 gap-3 px-4 pt-6">
        <Link href="/matches" className="metal-card flex items-center gap-3 p-4 active:scale-[0.98]">
          <Radio size={20} className="text-leather" />
          <span className="text-[14px] font-semibold text-ink">Live & matches</span>
        </Link>
        <Link href="/leagues" className="metal-card flex items-center gap-3 p-4 active:scale-[0.98]">
          <Trophy size={20} className="text-pitch" />
          <span className="text-[14px] font-semibold text-ink">Tournaments</span>
        </Link>
      </section>
    </div>
  );
}
