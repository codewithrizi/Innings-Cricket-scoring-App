"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { House, Radio, Shield, Trophy, Plus } from "lucide-react";
import { listMatchIds, loadMatch } from "@/lib/local-matches";

type Tab = { href: string; label: string; icon: typeof House; match: (p: string) => boolean };

const LEFT: Tab[] = [
  { href: "/", label: "Home", icon: House, match: (p) => p === "/" || p.startsWith("/search") },
  { href: "/matches", label: "Matches", icon: Radio, match: (p) => p.startsWith("/matches") || (p.startsWith("/match/") && !p.endsWith("/score")) },
];
const RIGHT: Tab[] = [
  { href: "/leagues", label: "Leagues", icon: Trophy, match: (p) => p.startsWith("/leagues") },
  { href: "/clubs", label: "Clubs", icon: Shield, match: (p) => p.startsWith("/clubs") || p.startsWith("/teams") },
];

function useHasLiveMatch(pathname: string): boolean {
  const [live, setLive] = useState(false);
  useEffect(() => {
    const ids = listMatchIds().slice(0, 15);
    setLive(ids.some((id) => {
      const m = loadMatch(id);
      return !!m && m.events.length > 0 && Date.now() - m.updatedAt < 1000 * 60 * 60 * 6;
    }));
  }, [pathname]);
  return live;
}

function TabItem({ tab, active, live, onTap }: { tab: Tab; active: boolean; live?: boolean; onTap: (href: string) => void }) {
  const Icon = tab.icon;
  return (
    <Link href={tab.href} prefetch={true} onPointerDown={() => onTap(tab.href)} onClick={() => onTap(tab.href)} aria-current={active ? "page" : undefined} className="relative flex min-w-[56px] flex-1 flex-col items-center justify-center gap-[3px] pt-2">
      <span className="relative">
        <Icon size={23} strokeWidth={active ? 2.4 : 1.8} className={active ? "text-navy" : "text-steel-500"} />
        {live && (
          <span className="absolute -right-1.5 -top-0.5 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-livepulse rounded-full bg-leather-soft" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white bg-leather-soft" />
          </span>
        )}
      </span>
      <span className={`text-[10px] font-semibold ${active ? "text-navy" : "text-steel-500"}`}>{tab.label}</span>
      {active && <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-navy" />}
    </Link>
  );
}

export default function IOSBottomNav() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const live = useHasLiveMatch(pathname);
  // Highlight the tapped tab instantly, before the page arrives.
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setPending(null), [pathname]);
  // Warm up every tab so switching feels instant.
  useEffect(() => {
    // Full prefetch (page data too, not just the skeleton) so switching tabs is instant.
    const warm = () => {
      for (const href of ["/", "/matches", "/score", "/leagues", "/clubs"]) router.prefetch(href, { kind: PrefetchKind.FULL });
      // The scoring screen used without internet: prefetching it pulls its JavaScript into the
      // phone's cache, so the saved page (see OfflineBanner) can actually run offline even on a
      // phone that has never scored a match online.
      if (navigator.onLine !== false) router.prefetch("/match/offline/score", { kind: PrefetchKind.FULL });
    };
    warm();
    const onVisible = () => document.visibilityState === "visible" && warm();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);
  const isActive = (t: Tab) => (pending ? pending === t.href : t.match(pathname));
  if (pathname.endsWith("/score") && pathname.startsWith("/match/")) return null;
  if (pathname === "/get-app" || pathname.startsWith("/overlay/")) return null;
  const scoreActive = pending ? pending === "/score" : pathname === "/score";
  // Watching a match: no floating Score button over the scorecard
  const watching = pathname.startsWith("/match/");
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-50 border-t border-black/10 bg-white" style={{ paddingBottom: "env(safe-area-inset-bottom)", bottom: "var(--ad-h, 0px)" }}>
      <div className="mx-auto flex h-[62px] max-w-md items-stretch px-2">
        {LEFT.map((t) => (
          <TabItem key={t.href} tab={t} active={isActive(t)} live={t.href === "/matches" && live} onTap={setPending} />
        ))}
        {!watching && (
        <div className="relative flex flex-1 justify-center">
          <Link
            href="/score"
            onPointerDown={() => setPending("/score")}
            aria-label="Score a match"
            className={`absolute -top-6 flex h-[58px] w-[58px] items-center justify-center rounded-full bg-gradient-to-b from-pitch-glow to-pitch text-white shadow-pill ring-[5px] ring-white transition active:scale-95 ${scoreActive ? "brightness-110" : ""}`}
          >
            <Plus size={26} strokeWidth={2.8} />
          </Link>
          <span className={`absolute bottom-[7px] text-[10px] font-bold ${scoreActive ? "text-pitch" : "text-steel-500"}`}>Score</span>
        </div>
        )}
        {RIGHT.map((t) => (
          <TabItem key={t.href} tab={t} active={isActive(t)} onTap={setPending} />
        ))}
      </div>
    </nav>
  );
}
