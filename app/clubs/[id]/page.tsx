import Link from "next/link";
import { seriesLabel } from "@/lib/series";
import { notFound } from "next/navigation";
import { ArrowLeft, Swords, BarChart3, CalendarDays, ChevronsRight, Crown, Info, MapPin, Pencil, Plus, Radio, Settings, Shield, Trophy } from "lucide-react";
import Leaderboard from "@/components/Leaderboard";
import { getTournamentStats } from "@/lib/tournament-stats-db";
import DbNotice from "@/components/DbNotice";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { tournamentLeaders, type Leader } from "@/lib/tournament-leaders";
import { toggleFollowClub } from "@/app/team-actions";
import ClubTabs, { type ClubTab } from "@/components/ClubTabs";
import { AddMember, FollowerItem, MemberItem, type FollowerRow, type MemberRow } from "@/components/ClubMembers";
import { cleanPerms, clubHas, type ClubRoleId } from "@/lib/club-roles";
import { isSuperAdmin } from "@/lib/access";
import type { LiveSummary } from "@/lib/live-summary";

export const dynamic = "force-dynamic";

const BALL_LABEL: Record<string, string> = { LEATHER: "Leather ball", TENNIS: "Tennis ball", TAPE: "Tape ball", PUFF: "Puff ball" };
const STATUS_RANK: Record<string, number> = { ONGOING: 0, REGISTRATION: 1, DRAFT: 2, COMPLETED: 3, CANCELLED: 4 };

function fmtDate(d: Date | null | undefined): string {
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" }) : "";
}
function fmtWhen(d: Date | null | undefined): string {
  return d ? d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" }) : "Date to be set";
}

export default async function ClubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  const club = await prisma.club.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true } },
      members: { orderBy: { joinedAt: "asc" }, include: { user: { select: { playerCode: true } } } },
      tournaments: { orderBy: { createdAt: "desc" }, select: { id: true, title: true, status: true, format: true, seriesType: true, seriesLength: true, startDate: true, endDate: true, _count: { select: { teams: true } } } },
      teams: { orderBy: { createdAt: "desc" }, select: { id: true, name: true, shortName: true, logoUrl: true, primaryColor: true, code: true } },
      _count: { select: { followers: true } },
    },
  });
  if (!club) notFound();
  const isOwner = user?.id === club.ownerId;
  const staff = { ownerId: club.ownerId, members: club.members.map((m) => ({ userId: m.userId, permissions: m.permissions })) };
  const canEdit = clubHas(staff, user?.id, "EDIT_CLUB");
  const canMembers = clubHas(staff, user?.id, "MEMBERS");
  const canRun = clubHas(staff, user?.id, "TOURNAMENTS");
  // Members and followers lists: only the club's own admins (and super admins)
  const isStaff = canEdit || canMembers || canRun || (await isSuperAdmin(user?.id));
  const [matchCount] = await Promise.all([
    prisma.match.count({ where: { tournament: { clubId: id }, status: "COMPLETED" } }).catch(() => 0),
    // Count a visit (not the club's own staff)
    !canEdit ? prisma.club.update({ where: { id }, data: { views: { increment: 1 } }, select: { id: true } }).catch(() => null) : null,
  ]);
  // Followers who are not members yet (owner / member managers can add them)
  const memberUserIds = new Set(club.members.map((m) => m.userId).filter(Boolean));
  const followerRows: FollowerRow[] = (
    !isStaff ? [] : await prisma.clubFollow.findMany({ where: { clubId: id }, orderBy: { createdAt: "desc" }, take: 200, select: { user: { select: { id: true, name: true, photoUrl: true, image: true, playerCode: true } } } }).catch(() => [])
  )
    .filter((f) => !memberUserIds.has(f.user.id))
    .map((f) => ({ userId: f.user.id, name: f.user.name ?? "Player", photo: f.user.photoUrl ?? f.user.image, code: f.user.playerCode }));
  const following = user ? !!(await prisma.clubFollow.findUnique({ where: { clubId_userId: { clubId: id, userId: user.id } } })) : false;

  // The tournament the club is running now (or the most recent one)
  // Drafts stay hidden from people who don't run the club's tournaments
  if (!canRun) club.tournaments = club.tournaments.filter((t) => t.status !== "DRAFT");
  const current = [...club.tournaments].sort((a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9))[0] ?? null;
  const [board, hof] = await Promise.all([
    current ? getTournamentStats(current.id).catch(() => null) : null,
    Promise.all(
      club.tournaments
        .filter((t) => t.status === "ONGOING" || t.status === "COMPLETED")
        .slice(0, 8)
        .map(async (t) => {
          const l = await tournamentLeaders(t.id, 1).catch(() => null);
          return { id: t.id, title: t.title, runs: l?.runs[0], wickets: l?.wickets[0] };
        }),
    ).then((r) => r.filter((x) => x.runs || x.wickets)),
  ]);

  const [leaders, fixtures, lives] = current
    ? await Promise.all([
        tournamentLeaders(current.id).catch(() => ({ runs: [], wickets: [], sixes: [] })),
        prisma.match.findMany({
          where: { tournamentId: current.id, homeTeamId: { not: null }, awayTeamId: { not: null } },
          orderBy: [{ scheduledAt: "asc" }, { matchNumber: "asc" }],
          select: { id: true, matchNumber: true, status: true, scheduledAt: true, venue: true, resultSummary: true, homeTeam: { select: { id: true, name: true, shortName: true, logoUrl: true, primaryColor: true } }, awayTeam: { select: { id: true, name: true, shortName: true, logoUrl: true, primaryColor: true } } },
          take: 200,
        }),
        prisma.liveMatch.findMany({ where: { tournamentId: current.id }, select: { id: true, fixtureId: true, status: true, summary: true } }),
      ])
    : [null, [], []];
  const liveByFixture = new Map(lives.filter((l) => l.fixtureId).map((l) => [l.fixtureId!, l]));
  const liveNow = fixtures.filter((m) => {
    const l = liveByFixture.get(m.id);
    return l && l.status !== "COMPLETED";
  });
  const upcoming = fixtures.filter((m) => m.status === "SCHEDULED" && !liveByFixture.has(m.id));
  const results = fixtures.filter((m) => m.status === "COMPLETED").reverse();
  const matchList = [...liveNow, ...upcoming.slice(0, Math.max(2, 5 - liveNow.length)), ...results.slice(0, 2)].slice(0, 6);

  const MATCHES = current && (
    <>
      {/* ── Tournament matches ── */}
        <section id="matches" className="m-4 scroll-mt-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-ink">Tournament matches</h2>
            <Link href={`/leagues/${current.id}`} className="text-[13px] font-semibold text-link">
              See all
            </Link>
          </div>
          {matchList.length === 0 ? (
            <p className="metal-card p-4 text-[13px] text-steel-500">Fixtures appear here once the organiser creates them.</p>
          ) : (
            <div className="space-y-2">
              {matchList.map((m) => {
                const live = liveByFixture.get(m.id);
                const sum = live?.summary as LiveSummary | undefined;
                const isLive = !!live && live.status !== "COMPLETED";
                const href = live ? `/match/${live.id}` : `/leagues/${current.id}`;
                return (
                  <Link key={m.id} href={href} className="metal-card block p-3.5 active:bg-black/[0.02]">
                    {[m.homeTeam!, m.awayTeam!].map((tm) => {
                      const sc = sum?.teams.find((x) => x.id === tm.id);
                      return (
                        <div key={tm.id} className="flex items-center gap-2.5 py-0.5">
                          {tm.logoUrl ? <img src={tm.logoUrl} alt="" className="h-7 w-7 rounded-full object-cover" /> : <span className="flex h-7 w-7 items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ background: tm.primaryColor }}>{tm.shortName}</span>}
                          <span className="flex-1 truncate text-[15px] font-semibold text-ink">{tm.name}</span>
                          {sc && sc.runs !== null && (
                            <span className="font-bold tabular text-ink">
                              {sc.runs}-{sc.wickets} <span className="text-[12px] font-normal text-steel-500">({sc.overs})</span>
                            </span>
                          )}
                        </div>
                      );
                    })}
                    <p className={`mt-1.5 text-[12px] font-semibold ${isLive ? "text-leather" : m.status === "COMPLETED" ? "text-pitch" : "text-steel-500"}`}>
                      {isLive ? (
                        <span className="flex items-center gap-1.5">
                          <Radio size={12} /> LIVE{sum?.need ? ` · need ${sum.need.runs} from ${sum.need.balls} balls` : ""}
                        </span>
                      ) : m.status === "COMPLETED" ? (
                        m.resultSummary ?? "Result"
                      ) : (
                        `Match ${m.matchNumber ?? ""} · ${fmtWhen(m.scheduledAt)}${m.venue ? ` · ${m.venue}` : ""}`
                      )}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
    </>
  );
  const eventList = (kind: "tournament" | "series") => {
    const list = club.tournaments.filter((t) => (kind === "series" ? !!t.seriesType : !t.seriesType));
    return (
      <section id={kind === "series" ? "series" : "tournaments"} className="metal-card m-4 scroll-mt-4">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-[16px] font-bold text-ink">{kind === "series" ? "Series" : "Tournaments"}</h2>
          {canRun && (
            <Link href={`/leagues/new?club=${id}${kind === "series" ? "&type=series" : ""}`} className="flex items-center gap-1 text-[13px] font-semibold text-link">
              <Plus size={14} /> {kind === "series" ? "New series" : "New tournament"}
            </Link>
          )}
        </div>
        {list.length === 0 ? (
          <p className="px-4 py-4 text-[13px] text-steel-500">{kind === "series" ? "No series yet. Best of 3, 5 or 7 between two teams, or a tri-series." : "No tournaments yet."}</p>
        ) : (
          <ul className="divide-y divide-black/[0.06]">
            {list.map((t) => (
              <li key={t.id}>
                <Link href={`/leagues/${t.id}`} className="flex items-center gap-3 px-4 py-3">
                  {kind === "series" ? <Swords size={18} className="text-amberx" /> : <Trophy size={18} className="text-amberx" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{t.title}</span>
                    <span className="text-[12px] text-steel-500">
                      {kind === "series" ? seriesLabel(t.seriesType, t.seriesLength) : `${t._count.teams} teams`} · {t.status === "DRAFT" ? "draft (only you can see it)" : t.status.toLowerCase()}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  };
  const TEAMS = (
      <section id="teams" className="metal-card m-4 scroll-mt-4">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-[16px] font-bold text-ink">Club teams</h2>
          {canRun && (
            <Link href={`/squads/new?club=${id}`} className="flex items-center gap-1 text-[13px] font-semibold text-link">
              <Plus size={14} /> New team
            </Link>
          )}
        </div>
        {club.teams.length === 0 ? (
          <p className="px-4 py-4 text-[13px] text-steel-500">No teams yet.</p>
        ) : (
          <ul className="divide-y divide-black/[0.06]">
            {club.teams.map((t) => (
              <li key={t.id}>
                <Link href={`/squads/${t.id}`} className="flex items-center gap-3 px-4 py-3">
                  {t.logoUrl ? <img src={t.logoUrl} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: t.primaryColor }}>{t.shortName}</span>}
                  <span className="flex-1 font-semibold text-ink">{t.name}</span>
                  <span className="text-[12px] text-steel-500">{t.code}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
  );
  const memberRows: MemberRow[] = club.members.map((m) => ({
    id: m.id,
    name: m.displayName,
    photo: m.photoUrl,
    code: m.user?.playerCode ?? null,
    role: (m.userId && m.userId === club.ownerId ? "OWNER" : m.role) as ClubRoleId,
    permissions: cleanPerms(m.permissions),
    isOwner: !!m.userId && m.userId === club.ownerId,
  }));
  const empty = (text: string) => <p className="metal-card m-4 p-4 text-[13px] text-steel-500">{text}</p>;

  const HOME = (
    <div className="space-y-4 p-4">
      <section className="metal-card overflow-hidden">
        <Link href={current ? `/leagues/${current.id}` : "#"} className="flex items-center gap-3 px-4 pt-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amberx text-ink">
            <Trophy size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[16px] font-bold text-ink">{current ? current.title : "Championship"}</span>
            <span className="block text-[12px] text-steel-500">
              {current
                ? `${current.status === "ONGOING" ? "Running now" : current.status === "COMPLETED" ? "Finished" : "Coming up"}${current.startDate ? ` · ${fmtDate(current.startDate)}${current.endDate ? ` to ${fmtDate(current.endDate)}` : ""}` : ""}`
                : "No tournament yet"}
            </span>
          </span>
          {current && <ChevronsRight size={22} className="text-amberx-soft" />}
        </Link>
        <ul className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]">
          {[
            { t: "Most runs", l: leaders?.runs[0] },
            { t: "Most wickets", l: leaders?.wickets[0] },
          ].map(({ t, l }) => (
            <li key={t} className="flex items-center gap-3 px-4 py-3">
              {l?.photo ? <img src={l.photo} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" /> : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy text-[17px] font-bold text-white">{l ? l.name.slice(0, 1).toUpperCase() : "?"}</span>}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-ink">{l ? l.name : "Nobody yet"}</p>
                <p className="truncate text-[12px] text-steel-500">
                  {t}
                  {l ? ` · ${l.team}` : ""}
                </p>
              </div>
              <span className="display text-[30px] font-bold leading-none text-ink">{l?.value ?? 0}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="metal-card overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="flex items-center gap-2 text-[16px] font-bold text-ink">
            <CalendarDays size={18} className="text-amberx-soft" /> Scheduled matches
          </h2>
          {current && (
            <Link href={`/leagues/${current.id}`} aria-label="All matches">
              <ChevronsRight size={22} className="text-amberx-soft" />
            </Link>
          )}
        </div>
        {upcoming.length === 0 ? (
          <p className="px-4 pb-4 pt-2 text-[13px] text-steel-500">No matches scheduled.</p>
        ) : (
          <ul className="mt-2 divide-y divide-black/[0.06]">
            {upcoming.slice(0, 3).map((m) => (
              <li key={m.id}>
                <Link href={current ? `/leagues/${current.id}` : "#"} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex -space-x-3">
                    {[m.homeTeam!, m.awayTeam!].map((tm) =>
                      tm.logoUrl ? <img key={tm.id} src={tm.logoUrl} alt="" className="h-11 w-11 rounded-full object-cover ring-2 ring-white" /> : <span key={tm.id} className="flex h-11 w-11 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white" style={{ background: tm.primaryColor }}>{tm.shortName}</span>,
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-ink">
                      {m.homeTeam!.shortName} vs {m.awayTeam!.shortName}
                    </span>
                    <span className="block truncate text-[12px] text-steel-500">
                      Match {m.matchNumber ?? ""} · {fmtWhen(m.scheduledAt)}
                      {m.venue ? ` · ${m.venue}` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-4 pt-2 text-center">
        {[
          ["Followers", club._count.followers],
          ["Club views", club.views],
          ["Matches", matchCount],
          ["Tournaments", club.tournaments.length],
        ].map(([l, v]) => (
          <div key={l as string}>
            <p className="text-[11px] text-steel-500">{l}</p>
            <p className="display text-[20px] font-bold leading-tight text-ink">{v}</p>
          </div>
        ))}
      </div>
    </div>
  );

  const HOF = (
    <section className="metal-card m-4 overflow-hidden">
      <div className="flex items-center gap-2 bg-navy px-4 py-3 text-white">
        <Crown size={18} className="text-amberx" />
        <h2 className="flex-1 text-[16px] font-bold">Hall of fame</h2>
      </div>
      {hof.length === 0 ? (
        <p className="p-4 text-[13px] text-steel-500">Each tournament&apos;s top run scorer and top wicket taker are listed here once matches are scored.</p>
      ) : (
        <ul className="divide-y divide-black/[0.06]">
          {hof.map((h) => (
            <li key={h.id} className="px-4 py-3">
              <Link href={`/leagues/${h.id}?tab=stats`} className="block truncate text-[15px] font-bold text-ink">
                {h.title}
              </Link>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[
                  ["Most runs", h.runs],
                  ["Most wickets", h.wickets],
                ].map(([t, l]) => {
                  const x = l as Leader | undefined;
                  return (
                    <div key={t as string} className="rounded-xl bg-canvas px-3 py-2">
                      <p className="text-[11px] text-steel-500">{t as string}</p>
                      <p className="truncate text-[14px] font-semibold text-ink">{x ? x.name : "None"}</p>
                      <p className="display text-[20px] font-bold leading-tight text-ink">{x?.value ?? 0}</p>
                    </div>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const INFO = (
    <div className="space-y-4 p-4">
      <section className="metal-card space-y-2.5 p-4">
        <h2 className="text-[16px] font-bold text-ink">About</h2>
        {club.about && <p className="text-[14px] text-ink-2">{club.about}</p>}
        <p className="flex items-center gap-1.5 text-[13px] text-steel-500">
          <MapPin size={13} /> {club.city}
          {club.establishedYear ? ` · Founded ${club.establishedYear}` : ""}
        </p>
        {club.ballTypes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {club.ballTypes.map((b) => (
              <span key={b} className="rounded-full bg-canvas px-3 py-1 text-[12px] font-semibold text-ink">
                {BALL_LABEL[b] ?? b}
              </span>
            ))}
          </div>
        )}
        <p className="text-[13px] text-steel-500">Owner: {club.owner.name ?? "club owner"}</p>
        {canEdit && (
          <Link href={`/clubs/${id}/edit`} className="btn-primary w-full">
            <Pencil size={17} /> Edit club details
          </Link>
        )}
      </section>
      {!isStaff && (
        <section className="metal-card flex items-center justify-between p-4">
          <span className="text-[15px] font-semibold text-ink">Members</span>
          <span className="text-[15px] font-bold text-ink">{memberRows.length}</span>
        </section>
      )}
      {isStaff && <section className="metal-card">
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <h2 className="text-[16px] font-bold text-ink">Members</h2>
          <span className="text-[13px] text-steel-500">{memberRows.length}</span>
        </div>
        {canMembers && <AddMember clubId={id} />}
        {isOwner && <p className="px-4 pt-3 text-[12px] text-steel-500">Tap ▾ next to a member to give a role and choose what they can do.</p>}
        <ul className="divide-y divide-black/[0.06]">
          {memberRows.map((m) => (
            <MemberItem key={m.id} m={m} canEditAccess={isOwner} canRemove={canMembers} />
          ))}
        </ul>
      </section>}
      {isStaff && <section className="metal-card">
        <div className="flex items-center justify-between px-4 pb-1 pt-4">
          <h2 className="text-[16px] font-bold text-ink">Followers</h2>
          <span className="text-[13px] text-steel-500">{club._count.followers}</span>
        </div>
        {canMembers && followerRows.length > 0 && <p className="px-4 text-[12px] text-steel-500">{isOwner ? "Pick a role and tap Add to make a follower a member, manager or admin." : "Tap Add to make a follower a club member."}</p>}
        {followerRows.length === 0 ? (
          <p className="px-4 pb-4 pt-1 text-[13px] text-steel-500">{club._count.followers > 0 ? "Every follower is already a member." : "No followers yet."}</p>
        ) : (
          <ul className="divide-y divide-black/[0.06]">
            {followerRows.map((f) => (
              <FollowerItem key={f.userId} clubId={id} f={f} canAdd={canMembers} canGiveRoles={isOwner} />
            ))}
          </ul>
        )}
      </section>}
    </div>
  );

  const tabs: ClubTab[] = [
    { id: "matches", label: "Matches", icon: <CalendarDays size={19} />, content: current ? <div className="pt-1">{MATCHES}</div> : empty(canRun ? "No tournament yet. Create one from Tournaments." : "Matches show here once the club runs a tournament.") },
    { id: "tournaments", label: "Tournaments", icon: <Trophy size={19} />, content: eventList("tournament") },
    { id: "series", label: "Series", icon: <Swords size={19} />, content: eventList("series") },
    {
      id: "stats",
      label: "Statistics",
      icon: <BarChart3 size={19} />,
      content:
        board && board.stats.matchesCounted > 0 ? (
          <div className="py-4">
            <div className="mb-3 flex items-center justify-between px-4">
              <h2 className="text-[18px] font-bold text-ink">Leaderboard</h2>
              <Link href={`/leagues/${current!.id}?tab=stats`} className="text-[13px] font-semibold text-link">
                Full stats
              </Link>
            </div>
            <Leaderboard stats={board.stats} links={board.links} />
          </div>
        ) : (
          empty("The leaderboard shows here once the club's tournament matches are scored.")
        ),
    },
    { id: "teams", label: "Teams", icon: <Shield size={19} />, content: TEAMS },
    { id: "hof", label: "Hall of fame", icon: <Crown size={19} />, content: HOF },
    { id: "info", label: "Info", icon: <Info size={19} />, content: INFO },
  ];

  return (
    <div className="pb-8">
      <header className="navy-band px-4 pb-4 pt-3">
        <Link href="/clubs" aria-label="Back" className="-ml-1 inline-flex rounded-full p-1.5 text-white/90 active:bg-white/10">
          <ArrowLeft size={22} />
        </Link>
        <div className="mt-3 flex items-end gap-3">
          {club.logoUrl ? (
            <img src={club.logoUrl} alt="" className="h-[84px] w-[84px] shrink-0 rounded-[22px] bg-white object-cover shadow-lg shadow-black/25" />
          ) : (
            <span className="flex h-[84px] w-[84px] shrink-0 items-center justify-center rounded-[22px] text-white shadow-lg shadow-black/25" style={{ background: club.primaryColor }}>
              <Shield size={36} />
            </span>
          )}
          <div className="flex items-center gap-2 pb-1">
            {user ? (
              <form action={toggleFollowClub.bind(null, id)}>
                <button className={`flex h-9 items-center rounded-xl px-4 text-[14px] font-bold ring-1 ring-inset ${following ? "bg-amberx text-ink ring-amberx" : "text-white ring-white/60"}`}>{following ? "Following" : "Follow"}</button>
              </form>
            ) : (
              <Link href={`/login?next=/clubs/${id}`} className="flex h-9 items-center rounded-xl px-4 text-[14px] font-bold text-white ring-1 ring-inset ring-white/60">
                Follow
              </Link>
            )}
            {canEdit && (
              <Link href={`/clubs/${id}/edit`} aria-label="Club settings" className="rounded-full p-1.5 text-amberx active:bg-white/10">
                <Settings size={24} />
              </Link>
            )}
          </div>
        </div>
        <h1 className="mt-3 truncate text-[24px] font-bold leading-tight">{club.name}</h1>
        <p className="text-[14px] text-white/65">
          {club.city}
          {club.establishedYear ? ` · Since ${club.establishedYear}` : ""}
        </p>
      </header>
      <ClubTabs tabs={tabs} home={HOME} />
    </div>
  );
}
