import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Radio, Trophy, Users } from "lucide-react";
import RecentMatches from "@/components/RecentMatches";
import BallIcon, { BALLS } from "@/components/BallIcon";

const SHORTCUTS = [
  { href: "/matches", label: "Matches", hint: "Live & recent", icon: Radio, tone: "text-pitch-glow bg-pitch/15" },
  { href: "/leagues", label: "Leagues", hint: "Tables & brackets", icon: Trophy, tone: "text-amberx bg-amberx/15" },
  { href: "/teams", label: "Teams", hint: "Your squads", icon: Users, tone: "text-tape-soft bg-tape/15" },
];

export default function HomePage() {
  return (
    <div className="px-4 pt-6">
      <header className="flex items-center gap-3">
        <Image src="/logo.png" alt="Innings" width={46} height={46} priority className="rounded-[13px] shadow-metal" />
        <div>
          <h1 className="display text-[34px] font-extrabold leading-none">Innings</h1>
          <p className="mt-0.5 text-[13px] text-steel-500">Score every ball, live</p>
        </div>
      </header>

      <section className="metal-card mt-6 p-5">
        <div className="pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-amberx/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -right-10 h-48 w-48 rounded-full bg-pitch/20 blur-3xl" />
        <h2 className="display relative text-[34px] font-extrabold leading-[0.95]">
          Pick a ball.
          <br />
          Start scoring.
        </h2>
        <p className="relative mt-2 text-[13px] text-steel-300">Tennis, hard and tape ball play by international rules. Puff ball switches to gully rules.</p>
        <div className="relative mt-5 grid grid-cols-4 gap-2">
          {BALLS.map((b) => (
            <Link
              key={b.kind}
              href={`/score?ball=${b.kind}`}
              data-ball={b.kind}
              className="group flex flex-col items-center gap-1.5 rounded-2xl border border-white/[0.06] bg-[#0b1130]/50 py-3 transition active:scale-95 active:border-accent/60"
            >
              <BallIcon kind={b.kind} size={44} className="transition-transform group-active:rotate-45" />
              <span className="text-[11px] font-semibold text-steel-300">{b.name.replace(" ball", "")}</span>
            </Link>
          ))}
        </div>
        <Link href="/score" className="btn-primary relative mt-4 w-full">
          New match <ChevronRight size={18} />
        </Link>
      </section>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {SHORTCUTS.map(({ href, label, hint, icon: Icon, tone }) => (
          <Link key={href} href={href} className="metal-card flex flex-col gap-3 p-3.5 active:scale-[0.98]">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
              <Icon size={20} />
            </span>
            <span>
              <span className="block text-[14px] font-bold">{label}</span>
              <span className="block text-[11px] text-steel-500">{hint}</span>
            </span>
          </Link>
        ))}
      </div>

      <section className="mt-7">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="display text-[24px] font-bold">Recent matches</h2>
          <Link href="/matches" className="text-[13px] font-semibold text-pitch-glow">
            See all
          </Link>
        </div>
        <RecentMatches limit={3} />
      </section>
    </div>
  );
}
