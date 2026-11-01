"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { House, Radio, Trophy, Users, Plus } from "lucide-react";
import { listMatchIds, loadMatch } from "@/lib/local-matches";

type Tab = {
  href: string;
  label: string;
  icon: typeof House;
  match: (p: string) => boolean;
};

const LEFT: Tab[] = [
  { href: "/matches", label: "Matches", icon: Radio, match: (p) => p.startsWith("/matches") || (p.startsWith("/match/") && !p.endsWith("/score")) },
  { href: "/leagues", label: "Leagues", icon: Trophy, match: (p) => p.startsWith("/leagues") },
];
const RIGHT: Tab[] = [
  { href: "/teams", label: "Teams", icon: Users, match: (p) => p.startsWith("/teams") },
  { href: "/", label: "Home", icon: House, match: (p) => p === "/" },
];

/** True if any locally-scored match is still in progress (drives the pulsing LIVE dot). */
function useHasLiveMatch(pathname: string): boolean {
  const [live, setLive] = useState(false);
  useEffect(() => {
    const ids = listMatchIds().slice(0, 15);
    setLive(
      ids.some((id) => {
        const m = loadMatch(id);
        if (!m || m.events.length === 0) return false;
        // Completed matches have a full second innings; cheap heuristic avoids replaying every match.
        return Date.now() - m.updatedAt < 1000 * 60 * 60 * 6 && !m.events.some((e) => e.kind === "END_INNINGS" && e.reason === "ABANDONED");
      }),
    );
  }, [pathname]);
  return live;
}

function TabItem({ tab, active, live }: { tab: Tab; active: boolean; live?: boolean }) {
  const Icon = tab.icon;
  return (
    <Link
      href={tab.href}
      aria-current={active ? "page" : undefined}
      className="group relative flex min-w-[56px] flex-1 flex-col items-center justify-center gap-[3px] pt-2 outline-none"
    >
      <span className="relative">
        <Icon
          size={23}
          strokeWidth={active ? 2.3 : 1.8}
          className={`transition-colors duration-200 ${active ? "text-pitch" : "text-steel-500 group-active:text-steel-300"}`}
        />
        {live && (
          <span className="absolute -right-1.5 -top-0.5 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-livepulse rounded-full bg-red-500" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-black bg-red-500" />
          </span>
        )}
      </span>
      <span className={`text-[10px] font-medium tracking-tight transition-colors ${active ? "text-pitch" : "text-steel-500"}`}>{tab.label}</span>
    </Link>
  );
}

export default function IOSBottomNav() {
  const pathname = usePathname() ?? "/";
  const live = useHasLiveMatch(pathname);

  // The scoring console is a full-screen instrument — hide the nav there.
  if (pathname.endsWith("/score") && pathname.startsWith("/match/")) return null;

  const scoreActive = pathname === "/score";

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-black/80 backdrop-blur-2xl backdrop-saturate-150"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex h-[64px] max-w-md items-stretch px-2">
        {LEFT.map((t) => (
          <TabItem key={t.href} tab={t} active={t.match(pathname)} live={t.href === "/matches" && live} />
        ))}

        {/* Center elevated circular action pill */}
        <div className="relative flex flex-1 justify-center">
          <Link
            href="/score"
            aria-label="Score a match"
            className={`absolute -top-6 flex h-[62px] w-[62px] flex-col items-center justify-center rounded-full border border-white/20 bg-gradient-to-b from-pitch-glow to-pitch text-black shadow-pill ring-[6px] ring-black/80 transition active:scale-95 ${
              scoreActive ? "brightness-110" : ""
            }`}
          >
            <Plus size={26} strokeWidth={2.6} />
          </Link>
          <span className={`absolute bottom-[7px] text-[10px] font-semibold tracking-tight ${scoreActive ? "text-pitch" : "text-steel-300"}`}>Score</span>
        </div>

        {RIGHT.map((t) => (
          <TabItem key={t.href} tab={t} active={t.match(pathname)} />
        ))}
      </div>
    </nav>
  );
}
