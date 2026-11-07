"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeft, Check, Settings2 } from "lucide-react";
import { createTournament, type ActionState } from "@/app/actions";
import { quickClub } from "@/app/quick-actions";
import type { HostClub } from "@/components/NewTournamentForm";

type Tpl = {
  id: string;
  icon: string;
  title: string;
  desc: string;
  teams: number;
  min: number;
  max: number;
  fixed?: boolean;
  format: "FRIENDLY_SERIES" | "SINGLE_ROUND_ROBIN" | "DOUBLE_ROUND_ROBIN" | "KNOCKOUT" | "GROUP_STAGE_KNOCKOUT";
  pools: number;
  advance: number;
  series?: "BILATERAL" | "TRI" | "QUAD";
  bestOf?: 3 | 5 | 7;
};

const TOURNAMENT: Tpl[] = [
  { id: "league-final", icon: "🏆", title: "League + Final", desc: "Everyone plays everyone, top 2 play the final", teams: 6, min: 3, max: 12, format: "GROUP_STAGE_KNOCKOUT", pools: 1, advance: 2 },
  { id: "league-semis", icon: "🥇", title: "League + Semis + Final", desc: "Everyone plays everyone, top 4 to the semi-finals", teams: 8, min: 4, max: 16, format: "GROUP_STAGE_KNOCKOUT", pools: 1, advance: 4 },
  { id: "pools2", icon: "🅰️", title: "2 Pools + Semis", desc: "Two pools, top 2 of each to the semi-finals", teams: 8, min: 6, max: 24, format: "GROUP_STAGE_KNOCKOUT", pools: 2, advance: 2 },
  { id: "pools4", icon: "🔢", title: "4 Pools + Quarters", desc: "Four pools, top 2 of each to the quarter-finals", teams: 16, min: 12, max: 40, format: "GROUP_STAGE_KNOCKOUT", pools: 4, advance: 2 },
  { id: "knockout", icon: "⚔️", title: "Knockout", desc: "Lose once and you're out", teams: 8, min: 4, max: 16, format: "KNOCKOUT", pools: 1, advance: 2 },
  { id: "league", icon: "📋", title: "League only", desc: "Everyone plays everyone, top of the table wins", teams: 6, min: 3, max: 12, format: "SINGLE_ROUND_ROBIN", pools: 1, advance: 2 },
];
const SERIES: Tpl[] = [
  { id: "bo3", icon: "3️⃣", title: "Best of 3", desc: "Two teams, first to win 2", teams: 2, min: 2, max: 2, fixed: true, format: "FRIENDLY_SERIES", pools: 1, advance: 2, series: "BILATERAL", bestOf: 3 },
  { id: "bo5", icon: "5️⃣", title: "Best of 5", desc: "Two teams, first to win 3", teams: 2, min: 2, max: 2, fixed: true, format: "FRIENDLY_SERIES", pools: 1, advance: 2, series: "BILATERAL", bestOf: 5 },
  { id: "tri", icon: "🔺", title: "Tri-series", desc: "Three teams, top 2 play the final", teams: 3, min: 3, max: 3, fixed: true, format: "GROUP_STAGE_KNOCKOUT", pools: 1, advance: 2, series: "TRI" },
  { id: "quad", icon: "🔷", title: "Quad-series", desc: "Four teams, top 2 play the final", teams: 4, min: 4, max: 4, fixed: true, format: "GROUP_STAGE_KNOCKOUT", pools: 1, advance: 2, series: "QUAD" },
];
const BALLS = [
  ["TENNIS", "Tennis"],
  ["TAPE", "Tape"],
  ["HARD_TENNIS", "Hard tennis"],
  ["LEATHER", "Hard ball"],
  ["PUFF", "Puff / gully"],
] as const;
const OVERS = [5, 6, 8, 10, 12, 15, 20];

export default function QuickTournament({ clubs, defaultClubId, kind }: { clubs: HostClub[]; defaultClubId?: string | null; kind: "tournament" | "series" }) {
  const list = kind === "series" ? SERIES : TOURNAMENT;
  const [state, action, pending] = useActionState<ActionState, FormData>(createTournament, undefined);
  const [step, setStep] = useState(0);
  const [tpl, setTpl] = useState<Tpl | null>(null);
  const [clubId, setClubId] = useState(defaultClubId ?? clubs[0]?.id ?? "");
  const [clubName, setClubName] = useState("");
  const [title, setTitle] = useState("");
  const [city, setCity] = useState(clubs.find((c) => c.id === (defaultClubId ?? clubs[0]?.id))?.city ?? "");
  const [venue, setVenue] = useState("");
  const [ball, setBall] = useState("TAPE");
  const [overs, setOvers] = useState(8);
  const [players, setPlayers] = useState(11);
  const [teamCount, setTeamCount] = useState(8);
  const [teamText, setTeamText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const names = useMemo(
    () =>
      teamText
        .split(/\n|,/)
        .map((s) => s.replace(/^\s*\d+[.)-]?\s*/, "").trim())
        .filter((s) => s.length >= 2)
        .slice(0, 64),
    [teamText],
  );
  const count = tpl?.fixed ? tpl.teams : Math.max(tpl?.min ?? 2, Math.min(tpl?.max ?? 64, Math.max(teamCount, names.length)));

  const pick = (t: Tpl) => {
    setTpl(t);
    setTeamCount(t.teams);
    setStep(1);
  };

  const submit = () =>
    start(async () => {
      setErr(null);
      if (!tpl) return;
      if (title.trim().length < 3) return setErr("Write a name (at least 3 letters).");
      if (city.trim().length < 2) return setErr("Write the city.");
      let cid = clubId;
      if (!cid) {
        const r = await quickClub(clubName || title, city);
        if (r.error || !r.id) return setErr(r.error ?? "Couldn't create your club.");
        cid = r.id;
        setClubId(r.id);
      }
      const gully = ball === "PUFF";
      const fd = new FormData();
      const put = (k: string, v: string | number) => fd.append(k, String(v));
      put("clubId", cid);
      put("title", title.trim());
      put("city", city.trim());
      if (venue.trim()) put("venue", venue.trim());
      put("ballType", ball);
      put("format", tpl.format);
      put("matchFormat", overs === 10 ? "T10" : overs === 20 ? "T20" : "CUSTOM");
      put("oversPerInnings", overs);
      put("maxOversPerBowler", Math.max(1, Math.ceil(overs / 5)));
      put("playersPerSide", gully ? Math.min(players, 8) : players);
      put("powerplayOvers", overs >= 8 ? Math.floor(overs * 0.3) : 0);
      put("groupCount", tpl.pools);
      put("teamCount", count);
      put("playoffStyle", "BRACKET");
      put("teamsAdvancingPerGroup", tpl.advance);
      put("poolAssign", "AUTO");
      put("wideRuns", 1);
      put("noBallRuns", 1);
      put("minusRunsPerWicket", 0);
      put("freeHit", "on");
      put("seriesType", tpl.series ?? "");
      if (tpl.series === "BILATERAL") put("seriesLength", tpl.bestOf ?? 3);
      put("roundsPlan", "");
      for (let i = 0; i < count; i++) {
        put("teamName", names[i] ?? "");
        put("teamPool", "");
      }
      action(fd);
    });

  const what = kind === "series" ? "series" : "tournament";
  const sel = "rounded-xl border px-3 py-2.5 text-[14px] font-semibold";
  const chip = (on: boolean) => `${sel} ${on ? "border-pitch bg-pitch/15 text-pitch-deep" : "border-black/10 bg-white text-ink"}`;

  return (
    <div className="space-y-4 p-4 pb-10">
      {/* progress */}
      <div className="flex items-center gap-2">
        {["Format", "Details", "Teams"].map((s, i) => (
          <div key={s} className="flex flex-1 items-center gap-2">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${i < step ? "bg-pitch text-white" : i === step ? "bg-navy text-white" : "bg-black/10 text-steel-500"}`}>{i < step ? <Check size={15} /> : i + 1}</span>
            <span className={`text-[13px] font-semibold ${i === step ? "text-ink" : "text-steel-500"}`}>{s}</span>
          </div>
        ))}
      </div>

      {step === 0 && (
        <>
          <h2 className="text-[20px] font-bold text-ink">What kind of {what}?</h2>
          <div className="grid gap-2.5">
            {list.map((t) => (
              <button key={t.id} type="button" onClick={() => pick(t)} className="metal-card flex items-center gap-3 p-3.5 text-left active:scale-[0.99]">
                <span className="text-[30px]">{t.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold text-ink">{t.title}</span>
                  <span className="block text-[13px] text-steel-500">{t.desc}</span>
                </span>
                {!t.fixed && <span className="shrink-0 rounded-full bg-canvas px-2.5 py-1 text-[12px] font-semibold text-steel-700">{t.teams} teams</span>}
              </button>
            ))}
          </div>
          <Link href={`/leagues/new?${kind === "series" ? "type=series&" : ""}mode=advanced${defaultClubId ? `&club=${defaultClubId}` : ""}`} className="flex items-center justify-center gap-2 py-2 text-[14px] font-semibold text-link">
            <Settings2 size={16} /> Something else? Use advanced setup
          </Link>
        </>
      )}

      {step === 1 && tpl && (
        <>
          <button type="button" onClick={() => setStep(0)} className="flex items-center gap-1 text-[14px] font-semibold text-link">
            <ChevronLeft size={16} /> {tpl.icon} {tpl.title}
          </button>
          <input className="field" placeholder={kind === "series" ? "Series name, e.g. Lions v Tigers Series" : "Tournament name, e.g. Ramadan Cup 2026"} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Name" />
          {clubs.length === 0 ? (
            <input className="field" placeholder="Your club or organiser name" value={clubName} onChange={(e) => setClubName(e.target.value)} aria-label="Club name" />
          ) : clubs.length > 1 ? (
            <select className="field" value={clubId} onChange={(e) => setClubId(e.target.value)} aria-label="Club">
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <input className="field" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} aria-label="City" />
            <input className="field" placeholder="Ground (optional)" value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Ground" />
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-steel-500">Ball</p>
            <div className="flex flex-wrap gap-2">
              {BALLS.map(([v, l]) => (
                <button key={v} type="button" onClick={() => { setBall(v); if (v === "PUFF") setPlayers(6); }} className={chip(ball === v)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-steel-500">Overs per side</p>
            <div className="flex flex-wrap gap-2">
              {OVERS.map((o) => (
                <button key={o} type="button" onClick={() => setOvers(o)} className={chip(overs === o)}>
                  {o}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-steel-500">Players per side</p>
            <div className="flex flex-wrap gap-2">
              {[6, 7, 8, 11].map((p) => (
                <button key={p} type="button" onClick={() => setPlayers(p)} className={chip(players === p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="btn-primary w-full" onClick={() => (title.trim().length < 3 ? setErr("Write a name (at least 3 letters).") : (setErr(null), setStep(2)))}>
            Next: teams
          </button>
          {err && <p className="text-[13px] font-semibold text-leather">{err}</p>}
        </>
      )}

      {step === 2 && tpl && (
        <>
          <button type="button" onClick={() => setStep(1)} className="flex items-center gap-1 text-[14px] font-semibold text-link">
            <ChevronLeft size={16} /> Details
          </button>
          {!tpl.fixed && (
            <div className="metal-card flex items-center justify-between p-3.5">
              <span className="text-[15px] font-semibold text-ink">Number of teams</span>
              <span className="flex items-center gap-3">
                <button type="button" onClick={() => setTeamCount(Math.max(tpl.min, count - 1))} className="h-9 w-9 rounded-full bg-canvas text-[20px] font-bold text-ink">
                  −
                </button>
                <span className="w-8 text-center text-[20px] font-extrabold text-ink tabular">{count}</span>
                <button type="button" onClick={() => setTeamCount(Math.min(tpl.max, count + 1))} className="h-9 w-9 rounded-full bg-canvas text-[20px] font-bold text-ink">
                  +
                </button>
              </span>
            </div>
          )}
          <label className="block">
            <span className="mb-1 block text-[13px] font-semibold text-steel-500">Team names, one per line (optional, you can add them later)</span>
            <textarea className="field" rows={Math.min(10, Math.max(4, count))} placeholder={"Lahore Lions\nKarachi Kings\nGulberg Gladiators\n…"} value={teamText} onChange={(e) => setTeamText(e.target.value)} />
          </label>
          <p className="text-[12px] text-steel-500">Tip: copy the list from WhatsApp and paste it here. Numbers like &quot;1.&quot; are removed.</p>
          <div className="rounded-xl bg-canvas p-3.5 text-[14px] text-ink">
            <p className="font-bold">
              {tpl.icon} {title || "Your " + what}
            </p>
            <p className="mt-0.5 text-steel-700">
              {tpl.title} · {count} teams{names.length ? ` (${Math.min(names.length, count)} named)` : ""} · {overs} overs · {BALLS.find((b) => b[0] === ball)?.[1]} ball · {players} a side
            </p>
          </div>
          <button type="button" disabled={pending || busy} onClick={submit} className="btn-primary w-full">
            {pending || busy ? "Creating…" : `Create ${what}`}
          </button>
          <p className="text-center text-[12px] text-steel-500">It stays a draft (only you see it) until you publish. You can change anything later.</p>
          {(err || state?.error) && <p className="text-[13px] font-semibold text-leather">{err ?? state?.error}</p>}
        </>
      )}
    </div>
  );
}
