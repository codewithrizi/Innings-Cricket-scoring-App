import { SITE } from "@/lib/site";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, KeyRound, LogOut, Pencil, Plus, Shield, Trophy, Users, Palette, ShieldCheck } from "lucide-react";
import { logout } from "@/app/actions";
import ShareCode from "@/components/ShareCode";
import CutoutBackfill from "@/components/CutoutBackfill";
import { displayPlayerId, isLegacyCode } from "@/lib/username";
import PlayerStats from "@/components/PlayerStats";
import BadgeGrid from "@/components/BadgeGrid";
import MissionsCard from "@/components/MissionsCard";
import RecordsCard from "@/components/RecordsCard";
import BallTypeCard from "@/components/BallTypeCard";
import { ballTypeStatsFor } from "@/lib/ball-type-stats-db";
import { recordsFor } from "@/lib/records-db";
import { careerNumbers } from "@/lib/badges-db";
import { featureOn } from "@/lib/feature-flags";
import DbNotice from "@/components/DbNotice";
import { BATTING_LABEL, BOWLING_LABEL, SPECIALITY_LABEL } from "@/lib/player-labels";
import { adminFor } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { ensurePlayerCode } from "@/lib/profile";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "My profile" };

export default async function AccountPage() {
  if (!hasDatabase) return <DbNotice />;
  const s = await getSessionUser();
  if (!s) redirect("/login?next=/account");
  const code = await ensurePlayerCode(s.id);
  const u = await prisma.user.findUnique({ where: { id: s.id }, include: { stats: true } });
  if (!u) redirect("/login");
  const photo = u.photoUrl ?? u.image;
  const isAdmin = !!(await adminFor(u.id));
  const [badgesOn, missionsOn] = await Promise.all([featureOn("badges"), featureOn("missions")]);
  const careerAll = badgesOn || missionsOn ? (await careerNumbers([u.id]).catch(() => null))?.get(u.id) : null;
  const career = badgesOn ? careerAll : null;
  const records = (await featureOn("records")) ? await recordsFor(u.id).catch(() => null) : null;
  const ballStats = await ballTypeStatsFor(u.id).catch(() => null);
  const tp = missionsOn ? await prisma.teamPlayer.findFirst({ where: { userId: u.id }, orderBy: { joinedAt: "desc" }, select: { team: { select: { name: true, shortName: true, primaryColor: true, logoUrl: true } } } }).catch(() => null) : null;
  const myTeam = tp ? { name: tp.team.name, shortName: tp.team.shortName, color: tp.team.primaryColor ?? "#006A4E", logo: tp.team.logoUrl } : null;
  return (
    <div className="pb-8">
      {photo && !u.photoCutUrl && <CutoutBackfill photo={photo} />}
      <header className="navy-band px-4 pb-5 pt-4">
        <div className="flex items-center gap-4">
          {photo ? (
            <img src={photo} alt="" className="h-20 w-20 rounded-full object-cover ring-2 ring-white/30" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-[28px] font-bold">{(u.name ?? "P").slice(0, 1)}</span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[22px] font-bold">{u.name ?? "Player"}</h1>
            <p className="text-[13px] text-white/70">
              {u.playingRole ? SPECIALITY_LABEL[u.playingRole] : "Role not set"}
              {u.battingStyle ? ` · ${BATTING_LABEL[u.battingStyle]}` : ""}
            </p>
            {u.bowlingStyle && u.bowlingStyle !== "NONE" && <p className="text-[13px] text-white/70">{BOWLING_LABEL[u.bowlingStyle]}</p>}
          </div>
          <Link href="/account/profile" aria-label="Edit profile" className="rounded-full bg-white/10 p-2.5">
            <Pencil size={18} />
          </Link>
        </div>
        <div className="mt-4">
          <ShareCode dark label="Your username is your Player ID. Give it to your captain" code={displayPlayerId(code)} shareText="Add me to your team on Innings. My username" />
        </div>
      </header>

      {isLegacyCode(code) && (
        <Link href="/account/profile" className="mx-4 mt-4 flex items-center justify-between rounded-xl bg-[#E8F1FF] px-4 py-3 text-[14px] font-semibold text-link">
          Choose your username. It becomes your Player ID <ChevronRight size={18} />
        </Link>
      )}

      {!u.playingRole && (
        <Link href="/account/profile?welcome=1" className="mx-4 mt-4 flex items-center justify-between rounded-xl bg-[#FFF4DC] px-4 py-3 text-[14px] font-semibold text-amberx-soft">
          Complete your player profile <ChevronRight size={18} />
        </Link>
      )}

      <section className="metal-card m-4">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="text-[16px] font-bold text-ink">My stats</h2>
          <Link href={`/players/${code}`} className="text-[13px] font-semibold text-link">
            Public profile
          </Link>
        </div>
        <PlayerStats s={u.stats} />
      </section>
      {records && <RecordsCard r={records} />}
      {ballStats && <BallTypeCard s={ballStats} />}
      {missionsOn && careerAll && (
        <MissionsCard
          c={careerAll}
          own
          player={{ name: u.name ?? "Player", photo: u.photoUrl ?? u.image ?? null, cut: u.photoCutUrl ?? null, team: myTeam }}
        />
      )}
      {career && <BadgeGrid c={career} own />}

      <div className="space-y-2 px-4">
        {[
          { href: "/teams", label: "My teams", icon: Users },
          { href: "/squads/new", label: "Create a team", icon: Plus },
          { href: "/clubs?mine=1", label: "My clubs", icon: Shield },
          { href: "/leagues?mine=1", label: "My tournaments", icon: Trophy },
          { href: "/settings", label: "Settings and app colours", icon: Palette },
          ...(isAdmin ? [{ href: "/admin", label: "Super admin", icon: ShieldCheck }, { href: "/admin/tokens", label: "Live stream access codes", icon: KeyRound }] : []),
        ].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="metal-card flex items-center gap-3 px-4 py-3.5 text-[15px] font-semibold text-ink">
            <Icon size={19} className="text-link" /> <span className="flex-1">{label}</span> <ChevronRight size={18} className="text-steel-700" />
          </Link>
        ))}
        <form action={logout} className="pt-3">
          <button className="btn-ghost w-full text-leather">
            <LogOut size={18} /> Sign out
          </button>
        </form>
        <div className="flex justify-center gap-5 pt-4 text-[13px] font-semibold text-steel-500">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/account/delete" className="text-leather">
            Delete account
          </Link>
        </div>
        <p className="pb-2 pt-3 text-center text-[12px] text-steel-500">
          {SITE.name} · {SITE.owner}
        </p>
      </div>
    </div>
  );
}
