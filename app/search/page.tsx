import PlayerCard, { type PlayerCardData } from "@/components/PlayerCard";
import Link from "next/link";
import { MapPin, Search, Shield, Trophy, Users } from "lucide-react";
import LiveMatchCard from "@/components/LiveMatchCard";
import DbNotice from "@/components/DbNotice";
import { prisma, hasDatabase } from "@/lib/prisma";
import type { LiveSummary } from "@/lib/live-summary";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const term = q.trim().slice(0, 60);
  const contains = { contains: term, mode: "insensitive" as const };

  let tournaments: { id: string; title: string; city: string; _count: { teams: number } }[] = [];
  let teams: { id: string; name: string; shortName: string; primaryColor: string; logoUrl: string | null; tournament: { title: string } }[] = [];
  let clubs: { id: string; name: string; city: string; logoUrl: string | null; primaryColor: string; _count: { members: number } }[] = [];
  let matches: { id: string; title: string; ballType: string; status: string; summary: unknown; updatedAt: Date }[] = [];
  let squads: { id: string; code: string; name: string; shortName: string; city: string | null; logoUrl: string | null; primaryColor: string; _count: { players: number } }[] = [];
  let players: PlayerCardData[] = [];

  if (hasDatabase && term.length >= 2) {
    [tournaments, teams, clubs, matches] = await Promise.all([
      prisma.tournament.findMany({ where: { status: { not: "DRAFT" }, OR: [{ title: contains }, { city: contains }] }, take: 10, select: { id: true, title: true, city: true, _count: { select: { teams: true } } } }),
      prisma.tournamentTeam.findMany({ where: { name: contains, registrationStatus: "APPROVED" }, take: 10, select: { id: true, name: true, shortName: true, primaryColor: true, logoUrl: true, tournament: { select: { title: true } } } }),
      prisma.club.findMany({ where: { OR: [{ name: contains }, { city: contains }] }, take: 10, select: { id: true, name: true, city: true, logoUrl: true, primaryColor: true, _count: { select: { members: true } } } }),
      prisma.liveMatch.findMany({ where: { status: { not: "RESET" }, OR: [{ teamAName: contains }, { teamBName: contains }, { title: contains }] }, orderBy: { updatedAt: "desc" }, take: 6, select: { id: true, title: true, ballType: true, status: true, summary: true, updatedAt: true } }),
    ]);
    const codeTerm = term.toUpperCase().replace(/\s/g, "");
    [squads, players] = await Promise.all([
      prisma.team.findMany({ where: { OR: [{ name: contains }, { code: { contains: codeTerm } }, { city: contains }] }, take: 10, select: { id: true, code: true, name: true, shortName: true, city: true, logoUrl: true, primaryColor: true, _count: { select: { players: true } } } }),
      prisma.user
        .findMany({
          where: { playerCode: { not: null }, OR: [{ name: contains }, { playerCode: { contains: term.replace(/^@/, "").replace(/\s/g, ""), mode: "insensitive" } }] },
          take: 10,
          select: { playerCode: true, name: true, photoUrl: true, image: true, city: true, playingRole: true, battingStyle: true, bowlingStyle: true, stats: true, _count: { select: { teamPlayers: true } } },
        })
        .then((rows) => {
          const want = term.replace(/^@/, "").replace(/\s/g, "").toLowerCase();
          return rows
            .map(({ _count, ...u }) => ({ ...u, teams: _count.teamPlayers }))
            .sort((a, b) => Number(b.playerCode?.toLowerCase() === want) - Number(a.playerCode?.toLowerCase() === want));
        }),
    ]);
  }
  const empty = term.length >= 2 && !tournaments.length && !teams.length && !clubs.length && !matches.length && !squads.length && !players.length;

  return (
    <div>
      <header className="navy-band px-4 pb-4 pt-4">
        <h1 className="text-[21px] font-bold">Search</h1>
        <form className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2.5">
          <Search size={18} className="text-white/60" />
          <input name="q" defaultValue={term} autoFocus placeholder="Players (@username), teams, tournaments, clubs" className="w-full bg-transparent text-[15px] text-white outline-none placeholder:text-white/50" aria-label="Search" />
        </form>
      </header>
      {!hasDatabase && <div className="pt-4"><DbNotice /></div>}
      <div className="space-y-5 p-4">
        {term.length < 2 && <p className="text-center text-[14px] text-steel-500">Type at least 2 letters.</p>}
        {empty && <p className="text-center text-[14px] text-steel-500">Nothing found for “{term}”. Try a city or a shorter name.</p>}
        {players.length > 0 && (
          <Section title="Players">
            {players.map((p) => (
              <PlayerCard key={p.playerCode!} p={p} />
            ))}
          </Section>
        )}
        {matches.length > 0 && (
          <Section title="Matches">
            {matches.map((m) => (
              <LiveMatchCard key={m.id} m={{ id: m.id, title: m.title, ballType: m.ballType, status: m.status, summary: m.summary as LiveSummary, updatedAt: m.updatedAt.toISOString() }} />
            ))}
          </Section>
        )}
        {tournaments.length > 0 && (
          <Section title="Tournaments">
            {tournaments.map((t) => (
              <Row key={t.id} href={`/leagues/${t.id}`} icon={<Trophy size={18} className="text-amberx" />} title={t.title} sub={<><MapPin size={11} /> {t.city} · {t._count.teams} teams</>} />
            ))}
          </Section>
        )}
        {teams.length > 0 && (
          <Section title="Tournament teams">
            {teams.map((t) => (
              <Row key={t.id} href={`/teams/${t.id}`} icon={t.logoUrl ? <img src={t.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: t.primaryColor }}>{t.shortName}</span>} title={t.name} sub={t.tournament.title} />
            ))}
          </Section>
        )}
        {squads.length > 0 && (
          <Section title="Teams">
            {squads.map((t) => (
              <Row key={t.id} href={`/squads/${t.id}`} icon={t.logoUrl ? <img src={t.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: t.primaryColor }}>{t.shortName}</span>} title={t.name} sub={<><b className="font-semibold text-ink-2">{t.code}</b>{t.city ? ` · ${t.city}` : ""} · {t._count.players} players</>} />
            ))}
          </Section>
        )}
        {clubs.length > 0 && (
          <Section title="Clubs">
            {clubs.map((c) => (
              <Row key={c.id} href={`/clubs/${c.id}`} icon={c.logoUrl ? <img src={c.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" /> : <Shield size={18} style={{ color: c.primaryColor }} />} title={c.name} sub={<><Users size={11} /> {c._count.members} players · {c.city}</>} />
            ))}
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[13px] font-bold text-steel-500">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Row({ href, icon, title, sub }: { href: string; icon: React.ReactNode; title: string; sub: React.ReactNode }) {
  return (
    <Link href={href} className="metal-card flex items-center gap-3 px-4 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas">{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold text-ink">{title}</span>
        <span className="flex items-center gap-1 truncate text-[12px] text-steel-500">{sub}</span>
      </span>
    </Link>
  );
}
