import Link from "next/link";
import { CalendarClock, MapPin } from "lucide-react";
import type { UpcomingFixture } from "@/lib/feed";

function Badge({ t }: { t: UpcomingFixture["home"] }) {
  return t.logoUrl ? (
    <img src={t.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full bg-white object-cover ring-1 ring-black/10" />
  ) : (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold text-white" style={{ background: t.color || "#0b6b4e" }}>
      {t.shortName.slice(0, 3)}
    </span>
  );
}

function when(iso: string | null) {
  if (!iso) return "Date to be fixed";
  const d = new Date(iso);
  const tz = { timeZone: "Asia/Karachi" } as const;
  const day = (x: Date) => x.toLocaleDateString("en-CA", tz);
  const today = day(new Date());
  const tomorrow = day(new Date(Date.now() + 864e5));
  const time = d.toLocaleTimeString("en-US", { ...tz, hour: "numeric", minute: "2-digit" });
  if (day(d) === today) return `Today · ${time}`;
  if (day(d) === tomorrow) return `Tomorrow · ${time}`;
  return `${d.toLocaleDateString("en-GB", { ...tz, weekday: "short", day: "numeric", month: "short" })} · ${time}`;
}

export default function UpcomingCard({ m }: { m: UpcomingFixture }) {
  return (
    <Link href={`/leagues/${m.tournamentId}`} className="metal-card block p-3.5 active:scale-[0.99]">
      <p className="truncate text-[12px] font-semibold text-steel-500">
        {m.tournament}
        {m.matchNumber ? ` · Match ${m.matchNumber}` : ""}
      </p>
      <div className="mt-2.5 flex items-center gap-2.5">
        <Badge t={m.home} />
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-ink">{m.home.name}</span>
      </div>
      <div className="mt-2 flex items-center gap-2.5">
        <Badge t={m.away} />
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-ink">{m.away.name}</span>
      </div>
      <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-pitch/10 px-2.5 py-1.5 text-[13px] font-semibold text-pitch-deep">
        <CalendarClock size={15} /> {when(m.scheduledAt)}
      </div>
      {m.venue && (
        <p className="mt-1.5 flex items-center gap-1.5 truncate text-[12px] text-steel-500">
          <MapPin size={13} /> {m.venue}
        </p>
      )}
    </Link>
  );
}
