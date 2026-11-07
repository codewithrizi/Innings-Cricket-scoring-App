"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, Coins, Lock, Minus, Plus, Shield } from "lucide-react";
import BallIcon, { BALLS, BALL_NAME } from "@/components/BallIcon";
import { newId, saveMatch } from "@/lib/local-matches";
import { myQuickTeams, quickTeamByCode, type QuickTeam } from "@/app/quick-actions";
import { DEFAULT_EXTRAS, DEFAULT_LOCAL_RULES, gullyPuffRules, presetRules, validateSetup, type BallKind, type MatchPreset, type MatchSetup, type PlayerRef } from "@/lib/scoring-engine";

type Step = "BALL" | "TEAMS" | "RULES" | "LINEUP" | "TOSS";

interface TeamDraft {
  name: string;
  short: string;
  playersText: string;
  captain: number;
  keeper: number;
  bench: number[];
  /** Loaded from a Team ID: logo, colour and linked accounts (name → user id) */
  code?: string;
  logoUrl?: string;
  color?: string;
  linked?: Record<string, string>;
}

const defaultPlayers = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix} Player ${i + 1}`).join("\n");

function shortFrom(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0] + (words[2]?.[0] ?? "")).toUpperCase();
  return name.trim().slice(0, 3).toUpperCase() || "TM";
}

function parsePlayers(text: string): string[] {
  return text
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function Stepper({ label, value, set, min, max, hint }: { label: string; value: number; set: (n: number) => void; min: number; max: number; hint?: string }) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <div>
        <div className="text-[15px]">{label}</div>
        {hint && <div className="text-[11px] text-steel-500">{hint}</div>}
      </div>
      <div className="flex items-center gap-3">
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => set(Math.max(min, value - 1))} className="rounded-full bg-black/[0.04] p-2 active:bg-black/[0.06]">
          <Minus size={16} />
        </button>
        <span className="tabular w-8 text-center text-[17px] font-semibold">{value}</span>
        <button type="button" aria-label={`Increase ${label}`} onClick={() => set(Math.min(max, value + 1))} className="rounded-full bg-black/[0.04] p-2 active:bg-black/[0.06]">
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between py-2.5">
      <span>
        <span className="block text-[15px]">{label}</span>
        {hint && <span className="block text-[11px] text-steel-500">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-[31px] w-[51px] rounded-full transition ${checked ? "bg-pitch" : "bg-black/[0.08]"}`}
      >
        <span className={`absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-[2px]"}`} />
      </button>
    </label>
  );
}

export default function NewMatchPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("BALL");
  const [ball, setBall] = useState<BallKind>("TENNIS");
  const gully = ball === "PUFF";
  const [error, setError] = useState<string | null>(null);

  const [a, setA] = useState<TeamDraft>({ name: "Team A", short: "TA", playersText: defaultPlayers("A", 11), captain: 0, keeper: 1, bench: [] });
  const [b, setB] = useState<TeamDraft>({ name: "Team B", short: "TB", playersText: defaultPlayers("B", 11), captain: 0, keeper: 1, bench: [] });

  const [preset, setPreset] = useState<MatchPreset>("CUSTOM");
  const [customOvers, setCustomOvers] = useState(8);
  const [playersPerSide, setPlayersPerSide] = useState(11);
  const [bowlerCap, setBowlerCap] = useState(2);
  const [powerplay, setPowerplay] = useState(2);
  const [wideRuns, setWideRuns] = useState(DEFAULT_EXTRAS.wideRuns);
  const [noBallRuns, setNoBallRuns] = useState(DEFAULT_EXTRAS.noBallRuns);
  const [freeHit, setFreeHit] = useState(true);
  const [wideReball, setWideReball] = useState(true);
  const [boxCricket, setBoxCricket] = useState(false);
  const [directRuns, setDirectRuns] = useState(2);
  const [netCatch, setNetCatch] = useState(false);
  const [minusRuns, setMinusRuns] = useState(0);
  const [lastManStands, setLastManStands] = useState(false);

  const [tossWinner, setTossWinner] = useState<"A" | "B">("A");
  const [decision, setDecision] = useState<"BAT" | "BOWL">("BAT");

  const overs = gully ? customOvers : preset === "T10" ? 10 : preset === "T20" ? 20 : preset === "ODI" ? 50 : customOvers;

  const chooseBall = (k: BallKind) => {
    const wasGully = ball === "PUFF";
    setBall(k);
    if (k === "HARD" && preset === "CUSTOM") {
      setPreset("T20");
      setBowlerCap(4);
      setPowerplay(6);
    } else if (k !== "HARD" && preset === "T20" && ball === "HARD") {
      setPreset("CUSTOM");
      setBowlerCap(2);
      setPowerplay(2);
    }
    if ((k === "PUFF") === wasGully) return;
    setPlayersPerSide(k === "PUFF" ? 8 : 11);
    if (k === "PUFF") {
      setA((d) => ({ ...d, playersText: defaultPlayers(d.name.split(" ").slice(-1)[0] || "Team A", 8), bench: [], keeper: -1 }));
      setB((d) => ({ ...d, playersText: defaultPlayers(d.name.split(" ").slice(-1)[0] || "Team B", 8), bench: [], keeper: -1 }));
      setCustomOvers(5);
      setBowlerCap(1);
      setWideRuns(1);
    } else {
      setA((d) => ({ ...d, playersText: defaultPlayers(d.name.split(" ").slice(-1)[0] || "Team A", 11), bench: [], keeper: 1 }));
      setB((d) => ({ ...d, playersText: defaultPlayers(d.name.split(" ").slice(-1)[0] || "Team B", 11), bench: [], keeper: 1 }));
      setCustomOvers(8);
      setBowlerCap(2);
    }
  };
  // Ball picked on the home screen (/score?ball=PUFF) skips straight to teams.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("ball") as BallKind | null;
    if (q && ["TENNIS", "HARD", "TAPE", "PUFF"].includes(q)) {
      chooseBall(q);
      setStep("TEAMS");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /**
   * Keep exactly `perSide` players in the playing side: players already on the bench stay there,
   * the captain and keeper stay in, the rest fill up in list order.
   */
  const fitLineup = (d: TeamDraft, count: number, perSide: number): number[] => {
    if (count <= perSide) return []; // small squad: everyone plays
    const keep = new Set<number>();
    for (const i of [d.captain, d.keeper]) if (i >= 0 && i < count && !d.bench.includes(i) && keep.size < perSide) keep.add(i);
    for (let i = 0; i < count && keep.size < perSide; i++) if (!d.bench.includes(i)) keep.add(i);
    for (let i = 0; i < count && keep.size < perSide; i++) keep.add(i);
    return Array.from({ length: count }, (_, i) => i).filter((i) => !keep.has(i));
  };
  const playersA = useMemo(() => parsePlayers(a.playersText), [a.playersText]);
  const playersB = useMemo(() => parsePlayers(b.playersText), [b.playersText]);

  const selectPreset = (p: MatchPreset) => {
    setPreset(p);
    const o = p === "T10" ? 10 : p === "T20" ? 20 : p === "ODI" ? 50 : customOvers;
    setBowlerCap(Math.max(1, Math.ceil(o / 5)));
    setPowerplay(p === "T20" ? 6 : p === "ODI" ? 10 : p === "T10" ? 2 : Math.min(2, o));
  };

  const buildSetup = (): MatchSetup => {
    const mkTeam = (id: string, d: TeamDraft, names: string[]) => {
      const playing: PlayerRef[] = names
        .map((n, i) => ({ id: `${id}${i + 1}`, name: n, isCaptain: i === d.captain, isWicketKeeper: i === d.keeper, ...(d.linked?.[n] ? { userId: d.linked[n] } : {}), _i: i }))
        .filter((p) => !d.bench.includes(p._i))
        .map(({ _i, ...p }) => p);
      return {
        id,
        name: d.name.trim() || (id === "A" ? "Team A" : "Team B"),
        shortName: (d.short.trim() || shortFrom(d.name)).slice(0, 4).toUpperCase(),
        players: playing,
        ...(d.logoUrl ? { logoUrl: d.logoUrl } : {}),
        ...(d.color ? { color: d.color } : {}),
      };
    };
    const teamA = mkTeam("A", a, playersA);
    const teamB = mkTeam("B", b, playersB);
    const extras = { ...DEFAULT_EXTRAS, wideRuns, noBallRuns, freeHitOnNoBall: freeHit, wideReball };
    const rules = gully
      ? gullyPuffRules(overs, Math.max(teamA.players.length, teamB.players.length), {
          maxOversPerBowler: bowlerCap,
          extras: { ...extras, freeHitOnNoBall: false, byesAllowed: false, legByesAllowed: false },
        })
      : presetRules(preset, overs, {
      playersPerSide,
      maxOversPerBowler: bowlerCap,
      powerplayOvers: Math.min(powerplay, overs),
      lastManStands,
      extras: { ...DEFAULT_EXTRAS, wideRuns, noBallRuns, freeHitOnNoBall: freeHit, wideReball },
      local: { ...DEFAULT_LOCAL_RULES, boxCricket: boxCricket ? { directBoundaryRuns: directRuns } : null, netCatchOut: netCatch, minusRunsPerWicket: minusRuns },
    });
    return {
      matchId: newId("m"),
      title: `${teamA.shortName} vs ${teamB.shortName} · ${overs} ov${gully ? " · Gully" : ""}`,
      ballType: ball,
      rules,
      teamA,
      teamB,
      toss: { winnerTeamId: tossWinner, decision },
    };
  };

  const next = () => {
    setError(null);
    if (step === "BALL") setStep("TEAMS");
    else if (step === "TEAMS") {
      if (playersA.length < 2 || playersB.length < 2) return setError("Each team needs at least 2 players.");
      if (!a.name.trim() || !b.name.trim()) return setError("Enter both team names.");
      setStep("RULES");
    } else if (step === "RULES") {
      setA((d) => ({ ...d, bench: fitLineup(d, playersA.length, playersPerSide) }));
      setB((d) => ({ ...d, bench: fitLineup(d, playersB.length, playersPerSide) }));
      setStep("LINEUP");
    } else if (step === "LINEUP") {
      for (const [d, list] of [[a, playersA], [b, playersB]] as const) {
        const playing = list.length - d.bench.length;
        const need = Math.min(playersPerSide, list.length);
        if (playing !== need) return setError(`${d.name}: choose ${need} players to play (now ${playing}).`);
      }
      setStep("TOSS");
    }
  };

  const lockAndStart = () => {
    try {
      const setup = buildSetup();
      validateSetup(setup);
      const now = Date.now();
      saveMatch({ setup, events: [], createdAt: now, updatedAt: now });
      // Without internet, open the saved score screen (the match id rides in the #hash)
      // (inside the app the screens ship with the APK, so it always opens that screen)
      if (process.env.NEXT_PUBLIC_BUNDLED === "1") router.push(`/match/offline/score#${setup.matchId}`);
      else if (navigator.onLine === false) window.location.href = `/match/offline/score#${setup.matchId}`;
      else router.push(`/match/${setup.matchId}/score`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const steps: Step[] = ["BALL", "TEAMS", "RULES", "LINEUP", "TOSS"];

  return (
    <div className="px-4" data-ball={ball}>
      <div className="navy-band -mx-4 px-4 pb-4 pt-4">
      <div className="flex items-end justify-between">
        <h1 className="text-[22px] font-bold leading-none">New match</h1>
        {step !== "BALL" && (
          <button onClick={() => setStep("BALL")} className="flex items-center gap-1.5 rounded-full bg-white/10 py-1 pl-1 pr-3 text-[12px] font-semibold text-white">
            <BallIcon kind={ball} size={22} /> {BALL_NAME[ball]}
          </button>
        )}
      </div>
      <div className="mt-3 flex gap-1.5">
        {steps.map((s, i) => (
          <button
            key={s}
            onClick={() => steps.indexOf(step) > i && setStep(s)}
            className={`h-1.5 flex-1 rounded-full transition-colors ${steps.indexOf(step) >= i ? "bg-mint" : "bg-white/15"}`}
            aria-label={`Step ${i + 1}`}
          />
        ))}
      </div>
      </div>

      {step === "BALL" && (
        <div className="mt-6">
          <p className="text-[15px] text-steel-300">Which ball are you playing with?</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {BALLS.map((bt) => {
              const active = ball === bt.kind;
              return (
                <button
                  key={bt.kind}
                  type="button"
                  data-ball={bt.kind}
                  onClick={() => chooseBall(bt.kind)}
                  aria-pressed={active}
                  className={`metal-card relative flex flex-col items-start p-4 text-left transition active:scale-[0.97] ${active ? "shadow-glow" : ""}`}
                >
                  <span className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-accent blur-2xl transition-opacity ${active ? "opacity-30" : "opacity-10"}`} />
                  {active && (
                    <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-accent-ink">
                      <Check size={14} strokeWidth={3} />
                    </span>
                  )}
                  <BallIcon kind={bt.kind} size={64} className={`transition-transform ${active ? "scale-110" : ""}`} />
                  <span className="display mt-3 text-[24px] font-bold leading-none">{bt.name}</span>
                  <span className={`mt-1.5 text-[12px] leading-snug ${bt.kind === "PUFF" ? "text-puff-soft" : "text-steel-500"}`}>{bt.rules}</span>
                </button>
              );
            })}
          </div>
          {gully && (
            <div className="mt-4 rounded-2xl border border-puff/30 bg-puff/10 p-4 text-[13px] leading-relaxed text-puff-soft">
              Puff ball uses your gully rules: one batter at a time, a touch off the bat is 1 run, four allowed, six is out, one-hand wall catch and body hit are out, wides score.
            </div>
          )}
        </div>
      )}

      {step === "TEAMS" && (
        <div className="mt-5 space-y-4">
          {([
            ["A", a, setA, playersA],
            ["B", b, setB, playersB],
          ] as const).map(([key, d, set, list]) => (
            <section key={key} className="metal-card space-y-3 p-4">
              <span className="label">Team {key}</span>
              <TeamIdLoader
                loaded={d.code}
                onLoad={(t) => {
                  const names = t.players.map((p) => p.name);
                  const cap = Math.max(0, t.players.findIndex((p) => p.captain));
                  const wk = t.players.findIndex((p) => p.keeper);
                  set({
                    name: t.name,
                    short: t.shortName,
                    playersText: names.join("\n"),
                    captain: cap,
                    keeper: wk >= 0 ? wk : Math.min(1, names.length - 1),
                    // a big squad: the first players play, the rest start on the bench (changeable in Line-up)
                    bench: names.length > playersPerSide ? fitLineup({ captain: cap, keeper: wk, bench: [] } as unknown as TeamDraft, names.length, playersPerSide) : [],
                    code: t.code,
                    logoUrl: t.logoUrl ?? undefined,
                    color: t.color,
                    linked: Object.fromEntries(t.players.filter((p) => p.userId).map((p) => [p.name, p.userId!])),
                  });
                }}
              />
              <div className="grid grid-cols-[1fr_80px] gap-2">
                <input className="field" placeholder="Team name" value={d.name} onChange={(e) => set({ ...d, name: e.target.value, short: shortFrom(e.target.value), code: undefined })} />
                <input className="field text-center uppercase" maxLength={4} placeholder="ABC" value={d.short} onChange={(e) => set({ ...d, short: e.target.value })} />
              </div>
              <textarea
                className="field min-h-[150px] font-mono text-[13px]"
                value={d.playersText}
                onChange={(e) => set({ ...d, playersText: e.target.value, bench: [] })}
                aria-label={`Team ${key} players, one per line`}
              />
              <p className="text-[11px] text-steel-500">{list.length} players · one name per line</p>
            </section>
          ))}
        </div>
      )}

      {step === "RULES" && gully && (
        <div className="mt-5 space-y-4">
          <section className="metal-card p-4">
            <span className="label">Puff ball match</span>
            <div className="mt-3 flex gap-2">
              {[3, 4, 5, 6, 8].map((o) => (
                <button key={o} onClick={() => setCustomOvers(o)} className={`flex-1 rounded-xl border py-2 text-[13px] ${customOvers === o ? "border-pitch text-pitch" : "border-black/10"}`}>
                  {o}
                </button>
              ))}
            </div>
            <Stepper label="Overs per innings" value={customOvers} set={setCustomOvers} min={1} max={30} />
            <Stepper label="Players per side" value={playersPerSide} set={setPlayersPerSide} min={2} max={15} hint="Bigger squads pick who plays in the next step" />
            <Stepper label="Max overs per bowler" value={bowlerCap} set={setBowlerCap} min={1} max={customOvers} />
            <Stepper label="Wide runs" value={wideRuns} set={setWideRuns} min={0} max={5} />
            <Toggle label="Re-bowl wides" hint="Wide does not count as a legal ball" checked={wideReball} onChange={setWideReball} />
          </section>
          <section className="metal-card p-4">
            <span className="label">Gully rules</span>
            <ul className="mt-3 space-y-2 text-[14px] text-steel-300">
              <li>• One batter at a time — no non-striker</li>
              <li>• Ball touches the bat = 1 run (no running, no 2s)</li>
              <li>• Four is allowed</li>
              <li>• Six is <span className="font-semibold text-leather">OUT</span></li>
              <li>• One-hand catch off the wall is out</li>
              <li>• Stumped and body hit are out</li>
              <li>• Wides score runs</li>
              <li>• Every player bats until out — teams can have any number of players</li>
            </ul>
          </section>
        </div>
      )}

      {step === "RULES" && !gully && (
        <div className="mt-5 space-y-4">
          <section className="metal-card p-4">
            <span className="label">Format</span>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {(["T10", "T20", "ODI", "CUSTOM"] as MatchPreset[]).map((p) => (
                <button key={p} onClick={() => selectPreset(p)} className={`rounded-xl border py-2.5 text-[13px] font-semibold ${preset === p ? "border-pitch bg-pitch/15 text-pitch" : "border-black/10 bg-black/[0.03]"}`}>
                  {p === "CUSTOM" ? "Custom" : p}
                </button>
              ))}
            </div>
            {preset === "CUSTOM" && (
              <>
                <div className="mt-3 flex gap-2">
                  {[4, 6, 8, 12, 15].map((o) => (
                    <button key={o} onClick={() => { setCustomOvers(o); setBowlerCap(Math.max(1, Math.ceil(o / 5))); }} className={`flex-1 rounded-xl border py-2 text-[13px] ${customOvers === o ? "border-pitch text-pitch" : "border-black/10"}`}>
                      {o}
                    </button>
                  ))}
                </div>
                <Stepper label="Overs per innings" value={customOvers} set={setCustomOvers} min={1} max={50} />
              </>
            )}
            <Stepper label="Players per side" value={playersPerSide} set={setPlayersPerSide} min={2} max={15} hint={Math.max(playersA.length, playersB.length) > playersPerSide ? `Squads have up to ${Math.max(playersA.length, playersB.length)} players: you'll pick the ${playersPerSide} who play next` : "Innings ends when all but one are out"} />
            <Stepper label="Max overs per bowler" value={bowlerCap} set={setBowlerCap} min={1} max={overs} hint={`e.g. 2 overs each in an 8-over game`} />
            <Stepper label="Powerplay overs" value={powerplay} set={setPowerplay} min={0} max={overs} />
          </section>

          <section className="metal-card p-4">
            <span className="label">Extras</span>
            <Stepper label="Wide penalty runs" value={wideRuns} set={setWideRuns} min={0} max={5} />
            <Stepper label="No-ball penalty runs" value={noBallRuns} set={setNoBallRuns} min={0} max={5} />
            <Toggle label="Re-bowl wides" hint="Wide does not count as a legal ball" checked={wideReball} onChange={setWideReball} />
            <Toggle label="Free hit after no-ball" checked={freeHit} onChange={setFreeHit} />
          </section>

          <section className="metal-card p-4">
            <span className="label">Local rules</span>
            <Toggle label="Box cricket direct boundary" hint="Ball straight into the net scores fixed runs" checked={boxCricket} onChange={setBoxCricket} />
            {boxCricket && <Stepper label="Direct boundary runs" value={directRuns} set={setDirectRuns} min={0} max={6} />}
            <Toggle label="Net catch is out" checked={netCatch} onChange={setNetCatch} />
            <Stepper label="Minus runs per wicket" value={minusRuns} set={setMinusRuns} min={0} max={10} hint="0 = off" />
            <Toggle label="Last man stands" hint="Final batter may bat alone" checked={lastManStands} onChange={setLastManStands} />
          </section>
        </div>
      )}

      {step === "LINEUP" && (
        <div className="mt-5 space-y-4">
          <p className="rounded-xl bg-pitch/10 px-3.5 py-2.5 text-[14px] font-semibold text-pitch-deep">
            {playersPerSide} players per side. Tap Playing / Bench to choose who plays. The innings ends when {gully || lastManStands ? `all ${playersPerSide}` : `${playersPerSide - 1}`} are out.
          </p>
          {([
            ["A", a, setA, playersA],
            ["B", b, setB, playersB],
          ] as const).map(([key, d, set, list]) => {
            const playing = list.length - d.bench.length;
            return (
              <section key={key} className="metal-card p-4">
                <div className="flex items-center justify-between">
                  <span className="label">{d.name}</span>
                  <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold tabular ${playing === Math.min(playersPerSide, list.length) ? "bg-pitch/15 text-pitch-deep" : "bg-amberx/20 text-amberx-soft"}`}>
                    Playing {playing}/{Math.min(playersPerSide, list.length)} · Bench {d.bench.length}
                  </span>
                </div>
                <div className="mt-3 space-y-1.5">
                  {list.map((name, i) => {
                    const benched = d.bench.includes(i);
                    return (
                      <div key={i} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${benched ? "opacity-45" : "bg-black/[0.03]"}`}>
                        <span className="tabular w-5 text-[12px] text-steel-500">{i + 1}</span>
                        <span className="flex-1 truncate text-[14px]">{name}</span>
                        <button onClick={() => set({ ...d, captain: i })} className={`rounded-md px-2 py-1 text-[11px] font-bold ${d.captain === i ? "bg-amberx text-black" : "bg-black/[0.04] text-steel-500"}`}>
                          C
                        </button>
                        {!gully && (
                          <button onClick={() => set({ ...d, keeper: i })} className={`rounded-md px-2 py-1 text-[11px] font-bold ${d.keeper === i ? "bg-pitch text-black" : "bg-black/[0.04] text-steel-500"}`}>
                            WK
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (benched && playing >= Math.min(playersPerSide, list.length)) {
                              setError(`Only ${playersPerSide} can play. Move someone to the bench first.`);
                              return;
                            }
                            setError(null);
                            set({ ...d, bench: benched ? d.bench.filter((x) => x !== i) : [...d.bench, i] });
                          }}
                          className={`rounded-md px-2 py-1 text-[11px] font-semibold ${benched ? "bg-navy text-white" : "bg-black/[0.04] text-steel-500"}`}
                        >
                          {benched ? "Bench" : "Playing"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {step === "TOSS" && (
        <div className="mt-5 space-y-4">
          <section className="metal-card p-4">
            <span className="label flex items-center gap-1.5">
              <Coins size={13} /> Toss won by
            </span>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(["A", "B"] as const).map((k) => (
                <button key={k} onClick={() => setTossWinner(k)} className={`rounded-2xl border px-3 py-4 text-[15px] font-semibold ${tossWinner === k ? "border-accent bg-accent/15" : "border-black/10 bg-black/[0.03]"}`}>
                  {(k === "A" ? a : b).name}
                </button>
              ))}
            </div>
            <span className="label mt-5 block">Elected to</span>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(["BAT", "BOWL"] as const).map((dcs) => (
                <button key={dcs} onClick={() => setDecision(dcs)} className={`rounded-2xl border px-3 py-4 text-[15px] font-semibold ${decision === dcs ? "border-accent bg-accent/15 text-accent" : "border-black/10 bg-black/[0.03]"}`}>
                  {dcs === "BAT" ? "Bat first" : "Bowl first"}
                </button>
              ))}
            </div>
          </section>
          <div className="flex items-start gap-3 rounded-2xl border border-amberx/25 bg-amberx/[0.06] p-4 text-[13px] text-amberx-soft">
            <Lock size={16} className="mt-0.5 shrink-0" />
            Confirming the toss permanently locks both Playing XIs, captains and wicket-keepers for this match.
          </div>
        </div>
      )}

      {error && <p className="mt-4 rounded-xl bg-leather/10 px-3 py-2 text-[13px] text-leather">{error}</p>}

      <div className="mt-6 pb-6">
        {step !== "TOSS" ? (
          <button onClick={next} className="btn-primary w-full">
            Continue <ChevronRight size={18} />
          </button>
        ) : (
          <button onClick={lockAndStart} className="btn-primary w-full">
            <Shield size={18} /> Confirm toss & lock lineups
          </button>
        )}
      </div>
    </div>
  );
}

/** Fill a side from a Team ID, or from one of your own teams. */
function TeamIdLoader({ loaded, onLoad }: { loaded?: string; onLoad: (t: QuickTeam) => void }) {
  const [code, setCode] = useState("");
  const [mine, setMine] = useState<{ code: string; name: string }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void myQuickTeams().then(setMine).catch(() => undefined);
  }, []);
  const go = async (c: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await quickTeamByCode(c);
      if ("error" in r) setMsg(r.error);
      else {
        onLoad(r);
        setCode("");
      }
    } catch {
      setMsg("Couldn't load the team. Check your internet.");
    }
    setBusy(false);
  };
  return (
    <div className="space-y-2 rounded-xl bg-canvas p-3">
      <div className="flex gap-2">
        <input className="field flex-1 !py-2.5 uppercase placeholder:normal-case" placeholder="Team ID, e.g. T-ABC123" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" aria-label="Team ID" />
        <button type="button" disabled={busy || code.trim().length < 5} onClick={() => go(code)} className="btn-primary shrink-0 !px-4 !py-2.5 text-[14px]">
          {busy ? "…" : "Load"}
        </button>
      </div>
      {mine.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {mine.map((t) => (
            <button key={t.code} type="button" disabled={busy} onClick={() => go(t.code)} className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${loaded === t.code ? "bg-navy text-white" : "bg-white text-ink"}`}>
              {t.name}
            </button>
          ))}
        </div>
      )}
      {loaded && <p className="text-[12px] font-semibold text-pitch-deep">Loaded {loaded}. Players with an account keep their stats.</p>}
      {msg && <p className="text-[12px] font-semibold text-leather">{msg}</p>}
    </div>
  );
}
