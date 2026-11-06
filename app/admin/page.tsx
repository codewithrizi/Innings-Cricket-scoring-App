import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { KeyRound, Search } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import AdminRow, { type AdminItem } from "@/components/AdminRow";
import AdminTeam from "@/components/AdminTeam";
import AdminBroadcast from "@/components/AdminBroadcast";
import StreamLockSwitch from "@/components/StreamLockSwitch";
import FeatureSwitches from "@/components/FeatureSwitches";
import { getFlags } from "@/lib/feature-flags";
import { overlayLocked } from "@/lib/settings";
import { adminFor, OWNER_ID } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Super admin" };

const TABS = [
  { id: "features", label: "Features" },
  { id: "match", label: "Matches" },
  { id: "tournament", label: "Tournaments" },
  { id: "series", label: "Series" },
  { id: "club", label: "Clubs" },
  { id: "team", label: "Teams" },
  { id: "user", label: "Players" },
  { id: "log", label: "Activity" },
] as const;

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string }> }) {
  if (!hasDatabase) return <DbNotice />;
  const s = await getSessionUser();
  if (!s) redirect("/login?next=/admin");
  const me = await adminFor(s.id);
  if (!me) notFound();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const tab = TABS.some((t) => t.id === sp.tab) ? sp.tab! : "match";
  const has = (f: string) => (q ? { [f]: { contains: q, mode: "insensitive" as const } } : {});
  const take = 40;

  let items: AdminItem[] = [];
  let logs: { id: string; text: string; when: string }[] = [];
  if (tab === "match") {
    const rows = await prisma.liveMatch.findMany({ where: q ? { OR: [has("title"), has("teamAName"), has("teamBName")] } : {}, orderBy: { updatedAt: "desc" }, take, select: { id: true, title: true, status: true, startedAt: true, scorer: { select: { name: true } } } });
    items = rows.map((m) => ({ kind: "match", id: m.id, title: m.title, sub: `${m.status.replace("_", " ").toLowerCase()} · ${day(m.startedAt)} · ${m.scorer?.name ?? "guest scorer"}`, href: `/match/${m.id}` }));
  } else if (tab === "tournament" || tab === "series") {
    const rows = await prisma.tournament.findMany({ where: { seriesType: tab === "series" ? { not: null } : null, ...has("title") }, orderBy: { createdAt: "desc" }, take, select: { id: true, title: true, city: true, status: true, createdAt: true, organizer: { select: { name: true } } } });
    items = rows.map((t) => ({ kind: "tournament", id: t.id, title: t.title, sub: `${t.status.toLowerCase()} · ${t.city} · by ${t.organizer.name ?? "?"} · ${day(t.createdAt)}`, href: `/leagues/${t.id}` }));
  } else if (tab === "club") {
    const rows = await prisma.club.findMany({ where: has("name"), orderBy: { createdAt: "desc" }, take, select: { id: true, name: true, city: true, logoUrl: true, owner: { select: { name: true } } } });
    items = rows.map((c) => ({ kind: "club", id: c.id, title: c.name, sub: `${c.city} · owner ${c.owner.name ?? "?"}`, href: `/clubs/${c.id}`, photo: c.logoUrl }));
  } else if (tab === "team") {
    const rows = await prisma.team.findMany({ where: q ? { OR: [has("name"), has("code")] } : {}, orderBy: { createdAt: "desc" }, take, select: { id: true, name: true, code: true, logoUrl: true, owner: { select: { name: true } }, _count: { select: { players: true } } } });
    items = rows.map((t) => ({ kind: "team", id: t.id, title: t.name, sub: `${t.code} · ${t._count.players} players · owner ${t.owner.name ?? "?"}`, href: `/squads/${t.id}`, photo: t.logoUrl }));
  } else if (tab === "user") {
    const rows = await prisma.user.findMany({ where: q ? { OR: [has("name"), has("playerCode"), has("email"), has("phone")] } : {}, orderBy: { createdAt: "desc" }, take, select: { id: true, name: true, playerCode: true, photoUrl: true, image: true, role: true, createdAt: true, streamFree: true } });
    items = rows.map((u) => ({
      kind: "user",
      id: u.id,
      title: u.name ?? "Player",
      sub: `${u.playerCode ? `@${u.playerCode}` : "no username"}${u.role === "ADMIN" || u.id === OWNER_ID ? " · admin" : ""}${u.streamFree ? " · free stream" : ""} · joined ${day(u.createdAt)}`,
      href: u.playerCode ? `/players/${u.playerCode}` : null,
      photo: u.photoUrl ?? u.image,
      username: u.playerCode,
      locked: u.id === OWNER_ID && !me.isOwner,
      streamFree: u.streamFree,
    }));
  } else {
    const rows = await prisma.adminLog.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { admin: { select: { name: true } } } });
    logs = rows.map((l) => ({ id: l.id, text: `${l.admin.name ?? "Admin"} · ${l.action}${l.detail ? ` · ${l.detail}` : ""}`, when: l.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }));
  }

  const admins = me.isOwner
    ? (await prisma.user.findMany({ where: { OR: [{ role: "ADMIN" }, { id: OWNER_ID }] }, select: { id: true, name: true, playerCode: true } })).map((a) => ({ id: a.id, name: a.name ?? "Player", username: a.playerCode, owner: a.id === OWNER_ID }))
    : [];

  return (
    <div className="pb-8">
      <PageHeader title="Super admin" subtitle={me.isOwner ? "Owner" : "Admin"} back="/account">
        <form className="mt-3.5 flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2.5">
          <input type="hidden" name="tab" value={tab} />
          <Search size={18} className="text-white/60" />
          <input name="q" defaultValue={q} placeholder="Search by name, username or team ID" className="w-full bg-transparent text-[15px] text-white outline-none placeholder:text-white/50" aria-label="Search" />
        </form>
        <div className="-mx-4 mt-3 flex gap-5 overflow-x-auto px-4">
          {TABS.map((t) => (
            <Link key={t.id} href={`/admin?tab=${t.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`shrink-0 pb-1 text-[14px] font-semibold ${tab === t.id ? "border-b-2 border-white text-white" : "text-white/50"}`}>
              {t.label}
            </Link>
          ))}
        </div>
      </PageHeader>

      {tab === "match" && !q && <StreamLockSwitch locked={await overlayLocked()} />}
      {me.isOwner && tab === "match" && !q && <AdminTeam admins={admins} />}
      {tab === "match" && !q && <AdminBroadcast phones={await prisma.pushToken.count()} />}
      {tab === "match" && !q && (
        <Link href="/admin/tokens" className="metal-card mx-4 mt-4 flex items-center gap-3 px-4 py-3.5 text-[15px] font-semibold text-ink">
          <KeyRound size={18} className="text-pitch-deep" /> Live stream access codes
        </Link>
      )}

      {tab === "user" && !q && <PlayerCounts />}
      {tab === "features" && <FeatureSwitches flags={await getFlags()} canEdit={me.isOwner} />}

      {tab !== "features" && <section className="metal-card m-4">
        {tab === "log" ? (
          <ul className="divide-y divide-black/[0.06]">
            {logs.length === 0 && <li className="p-4 text-center text-[13px] text-steel-500">Nothing yet. Every edit and delete shows up here.</li>}
            {logs.map((l) => (
              <li key={l.id} className="px-4 py-3">
                <p className="text-[14px] text-ink">{l.text}</p>
                <p className="text-[12px] text-steel-500">{l.when}</p>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="divide-y divide-black/[0.06]">
            {items.length === 0 && <li className="p-4 text-center text-[13px] text-steel-500">{q ? `Nothing matches “${q}”.` : "Nothing here yet."}</li>}
            {items.map((it) => (
              <AdminRow key={it.id} item={it} />
            ))}
          </ul>
        )}
      </section>}
    </div>
  );
}

/** Sign-up numbers for the Players tab (Pakistan time). */
async function PlayerCounts() {
  const now = new Date();
  const pkToday = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(now)}T00:00:00+05:00`);
  const week = new Date(now.getTime() - 7 * 864e5);
  const month = new Date(now.getTime() - 30 * 864e5);
  const [total, today, last7, last30, withProfile, phones] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: pkToday } } }),
    prisma.user.count({ where: { createdAt: { gte: week } } }),
    prisma.user.count({ where: { createdAt: { gte: month } } }),
    prisma.user.count({ where: { playingRole: { not: null } } }),
    prisma.pushToken.findMany({ distinct: ["userId"], select: { userId: true } }).then((r) => r.length),
  ]);
  const cells: [string, number][] = [
    ["Total players", total],
    ["Joined today", today],
    ["Last 7 days", last7],
    ["Last 30 days", last30],
    ["Profile set up", withProfile],
    ["Notifications on", phones],
  ];
  return (
    <section className="m-4 mb-0 grid grid-cols-3 gap-2">
      {cells.map(([l, n], i) => (
        <div key={l} className={`metal-card p-3 text-center ${i === 0 ? "col-span-3" : ""}`}>
          <p className={`font-extrabold tabular text-ink ${i === 0 ? "text-[34px]" : "text-[22px]"}`}>{n.toLocaleString("en-US")}</p>
          <p className="text-[12px] font-semibold text-steel-500">{l}</p>
        </div>
      ))}
    </section>
  );
}
