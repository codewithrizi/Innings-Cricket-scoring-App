import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart3, CalendarDays, Info, MapPin, Pencil, Plus, Radio, Settings, Shield, Trophy, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { tournamentLeaders, type Leader } from "@/lib/tournament-leaders";
import { toggleFollowClub } from "@/app/team-actions";
import ClubTabs, { type ClubTab } from "@/components/ClubTabs";
import { AddMember, MemberItem, type MemberRow } from "@/components/ClubMembers";
import { cleanPerms, clubHas, type ClubRoleId } from "@/lib/club-roles";
import type { LiveSummary } from "@/lib/live-summary";

export const dynamic = "force-dynamic";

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
      tournaments: { orderBy: { createdAt: "desc" }, select: { id: true, title: true, status: true, format: true, startDate: true, endDate: true, _count: { select: { teams: true } } } },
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
  const following = user ? !!(await prisma.clubFollow.findUnique({ where: { clubId_userId: { clubId: id, userId: user.id } } })) : false;

  // The tournament the club is running now (or the most recent one)
  const current = [...club.tournaments].sort((a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9))[0] ?? null;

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
  const hasLeaders = !!leaders && (leaders.runs.length > 0 || leaders.wickets.length > 0);

  const STATS = current && (
    <>
      {/* ── Current tournament with leaders ── */}
        <section id="stats" className="metal-card m-4 scroll-mt-4 p-4">
          <Link href={`/leagues/${current.id}`} className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amberx text-ink">
              <Trophy size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-bold text-ink">{current.title}</span>
              <span className="block text-[12px] text-steel-500">
                {current.status === "ONGOING" ? "Running now" : current.status === "COMPLETED" ? "Finished" : "Coming up"}
                {current.startDate ? ` · ${fmtDate(current.startDate)}${current.endDate ? ` to ${fmtDate(current.endDate)}` : ""}` : ` · ${current._count.teams} teams`}
              </span>
            </span>
            {liveNow.length > 0 && <span className="rounded bg-leather px-1.5 py-0.5 text-[10px] font-bold text-white">LIVE</span>}
          </Link>

          {hasLeaders ? (
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <LeaderCard title="Most runs" unit="runs" list={leaders!.runs} tone="navy" detail={(l) => `${l.sub} balls · ${l.matches} m`} />
              <LeaderCard title="Most wickets" unit="wkts" list={leaders!.wickets} tone="gold" detail={(l) => `${l.sub} runs · ${l.matches} m`} />
            </div>
          ) : (
            <p className="mt-3 rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-steel-500">Top run scorer and top wicket taker appear here once matches are scored.</p>
          )}
          {leaders && leaders.sixes.length > 0 && (
            <p className="mt-2.5 flex items-center justify-between rounded-xl bg-canvas px-3 py-2 text-[13px]">
              <span className="text-steel-500">Most sixes</span>
              <span className="font-semibold text-ink">
                {leaders.sixes[0].name} <span className="text-steel-500">({leaders.sixes[0].team})</span> · {leaders.sixes[0].value}
              </span>
            </p>
          )}
          <Link href={`/leagues/${current.id}?tab=table`} className="mt-3 block text-center text-[13px] font-bold text-link">
            Points table and all matches
          </Link>
        </section>
    </>
  );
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
  const TOURNAMENTS = (
      <section id="tournaments" className="metal-card m-4 scroll-mt-4">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-[16px] font-bold text-ink">Tournaments</h2>
          {canRun && (
            <Link href={`/leagues/new?club=${id}`} className="flex items-center gap-1 text-[13px] font-semibold text-link">
              <Plus size={14} /> New tournament
            </Link>
          )}
        </div>
        {club.tournaments.length === 0 ? (
          <p className="px-4 py-4 text-[13px] text-steel-500">No tournaments yet.</p>
        ) : (
          <ul className="divide-y divide-black/[0.06]">
            {club.tournaments.map((t) => (
              <li key={t.id}>
                <Link href={`/leagues/${t.id}`} className="flex items-center gap-3 px-4 py-3">
                  <Trophy size={18} className="text-amberx" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{t.title}</span>
                    <span className="text-[12px] text-steel-500">
                      {t._count.teams} teams · {t.status.toLowerCase()}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
  );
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

  const tabs: ClubTab[] = [
    {
      id: "matches",
      label: "Matches",
      icon: <CalendarDays size={19} />,
      content: current ? <div className="pt-1">{MATCHES}</div> : empty(canRun ? "No tournament yet. Create one from Events." : "Matches show here once the club runs a tournament."),
    },
    { id: "events", label: "Events", icon: <Trophy size={19} />, content: TOURNAMENTS },
    { id: "stats", label: "Stats", icon: <BarChart3 size={19} />, content: current ? STATS : empty("Top run scorer and top wicket taker show here once the club's tournament matches are scored.") },
    { id: "teams", label: "Teams", icon: <Shield size={19} />, content: TEAMS },
    {
      id: "members",
      label: "Members",
      icon: <Users size={19} />,
      content: (
        <section className="metal-card m-4">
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
        </section>
      ),
    },
    {
      id: "about",
      label: "About",
      icon: <Info size={19} />,
      content: (
        <section className="metal-card m-4 space-y-3 p-4">
          <h2 className="text-[16px] font-bold text-ink">About</h2>
          <p className="text-[14px] text-ink-2">{club.about || "No description yet."}</p>
          <p className="flex items-center gap-1.5 text-[13px] text-steel-500">
            <MapPin size={13} /> {club.city}
          </p>
          <p className="text-[13px] text-steel-500">Owner: {club.owner.name ?? "club owner"}</p>
          {canEdit && (
            <Link href={`/clubs/${id}/edit`} className="btn-primary w-full">
              <Pencil size={17} /> Edit club details
            </Link>
          )}
        </section>
      ),
    },
  ];

  return (
    <div className="pb-8">
      <PageHeader
        title={club.name}
        subtitle={club.city}
        back="/clubs"
        action={
          canEdit ? (
            <Link href={`/clubs/${id}/edit`} aria-label="Club settings" className="rounded-full p-2 text-white/90 active:bg-white/10">
              <Settings size={20} />
            </Link>
          ) : undefined
        }
      >
        <div className="mt-4 flex items-center gap-4">
          {club.logoUrl ? (
            <img src={club.logoUrl} alt="" className="h-20 w-20 shrink-0 rounded-2xl bg-white object-cover ring-2 ring-white/30" />
          ) : (
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl text-white ring-2 ring-white/30" style={{ background: club.primaryColor }}>
              <Shield size={34} />
            </span>
          )}
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[13px] text-white/70">
              <MapPin size={12} /> {club.city} · {club._count.followers} follower{club._count.followers === 1 ? "" : "s"}
            </p>
            <p className="text-[13px] text-white/60">Run by {club.owner.name ?? "club owner"}</p>
            <div className="mt-2.5 flex gap-2">
              {user ? (
                <form action={toggleFollowClub.bind(null, id)}>
                  <button className={`flex h-9 items-center rounded-xl px-4 text-[14px] font-bold ${following ? "bg-amberx text-ink" : "bg-white text-navy"}`}>{following ? "Following" : "Follow"}</button>
                </form>
              ) : (
                <Link href={`/login?next=/clubs/${id}`} className="flex h-9 items-center rounded-xl bg-white px-4 text-[14px] font-bold text-navy">
                  Follow
                </Link>
              )}
            </div>
          </div>
        </div>

      </PageHeader>
      <ClubTabs tabs={tabs} initial={current ? "matches" : "members"} />
    </div>
  );
}

function LeaderCard({ title, unit, list, tone, detail }: { title: string; unit: string; list: Leader[]; tone: "navy" | "gold"; detail: (l: Leader) => string }) {
  const top = list[0];
  const box = tone === "navy" ? "bg-navy text-white" : "bg-amberx text-ink";
  if (!top) {
    return <div className={`rounded-2xl p-3 text-[13px] opacity-60 ${box}`}>{title}: none yet</div>;
  }
  const name = (
    <span className="flex items-center gap-2">
      {top.photo ? (
        <img src={top.photo} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
      ) : (
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${tone === "navy" ? "bg-amberx text-ink" : "bg-navy text-white"}`}>{top.name.slice(0, 1).toUpperCase()}</span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-bold">{top.name}</span>
        <span className="block truncate text-[11px] font-semibold opacity-75">{top.team}</span>
      </span>
    </span>
  );
  return (
    <div className={`rounded-2xl p-3 ${box}`}>
      {top.code ? <Link href={`/players/${top.code}`}>{name}</Link> : name}
      <div className="mt-2 flex items-baseline justify-between">
        <span className="text-[12px] font-semibold opacity-80">{title}</span>
        <span className="display text-[30px] font-bold leading-none">
          {top.value} <span className="text-[12px] font-semibold opacity-70">{unit}</span>
        </span>
      </div>
      <p className="mt-0.5 text-right text-[11px] opacity-70">{detail(top)}</p>
      {list.length > 1 && (
        <ol className={`mt-2 space-y-0.5 border-t pt-1.5 text-[12px] ${tone === "navy" ? "border-white/15" : "border-black/10"}`}>
          {list.slice(1).map((l, i) => (
            <li key={l.key} className="flex justify-between gap-2">
              <span className="truncate">
                {i + 2}. {l.name}
              </span>
              <span className="font-bold tabular">{l.value}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
