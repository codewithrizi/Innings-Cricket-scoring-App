import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Radio, Trophy, Users, Zap } from "lucide-react";
import RecentMatches from "@/components/RecentMatches";

export default function HomePage() {
  return (
    <div className="px-4 pt-6">
      <header className="flex items-center gap-3">
        <Image src="/logo.png" alt="Innings" width={48} height={48} priority className="rounded-[12px] shadow-metal" />
        <div>
          <h1 className="text-[28px] font-bold leading-none tracking-tight">Innings</h1>
          <p className="muted mt-1 text-[13px]">Broadcast-standard cricket scoring</p>
        </div>
      </header>

      <Link href="/score" className="metal-card mt-6 block p-5 active:scale-[0.99]">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-pitch/20 blur-3xl" />
        <span className="label flex items-center gap-1.5 !text-pitch">
          <Zap size={13} /> Quick match
        </span>
        <p className="mt-2 text-[22px] font-semibold leading-snug">Start scoring in under 30 seconds</p>
        <p className="muted mt-1 text-[13px]">T10, T20, ODI or any custom length. Works offline, streams live when online.</p>
        <span className="btn-primary mt-4 !py-3">
          New match <ChevronRight size={18} />
        </span>
      </Link>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          { href: "/matches", label: "Matches", icon: Radio },
          { href: "/leagues", label: "Leagues", icon: Trophy },
          { href: "/teams", label: "Teams", icon: Users },
        ].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="metal-card flex flex-col items-center gap-2 py-4 active:scale-[0.98]">
            <Icon size={22} className="text-steel-300" />
            <span className="text-[13px] font-medium">{label}</span>
          </Link>
        ))}
      </div>

      <section className="mt-7">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[19px] font-semibold tracking-tight">Recent matches</h2>
          <Link href="/matches" className="text-[13px] text-pitch">
            See all
          </Link>
        </div>
        <RecentMatches limit={3} />
      </section>
    </div>
  );
}
