"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { Shield, Shuffle, Hand } from "lucide-react";
import { createTournament, type ActionState } from "@/app/actions";
import { planBreakdown, type RoundPlan } from "@/lib/rounds";

const sel = "field appearance-none";
const POOL_CHOICES = [2, 3, 4, 6, 8];

export interface HostClub {
  id: string;
  name: string;
  city: string;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={`rounded-xl border px-3 py-2.5 text-[14px] font-semibold ${on ? "border-pitch bg-pitch/15 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
      {children}
    </button>
  );
}

export default function NewTournamentForm({ clubs, defaultClubId, kind = "tournament" }: { clubs: HostClub[]; defaultClubId?: string | null; kind?: "tournament" | "series" }) {
  const isSeries = kind === "series";
  const [state, action, pending] = useActionState<ActionState, FormData>(createTournament, undefined);
  const [clubId, setClubId] = useState(defaultClubId ?? clubs[0]?.id ?? "");
  const club = clubs.find((c) => c.id === clubId);
  const [teamCount, setTeamCount] = useState(isSeries ? 2 : 8);
  const [poolMode, setPoolMode] = useState<"SINGLE" | "MULTI" | "KNOCKOUT" | "SERIES">(isSeries ? "SERIES" : "SINGLE");
  const [seriesKind, setSeriesKind] = useState<"BILATERAL" | "TRI" | "QUAD">("BILATERAL");
  const [bestOf, setBestOf] = useState<3 | 5 | 7>(3);
  const [pools, setPools] = useState(2);
  const [rounds, setRounds] = useState<1 | 2>(1);
  const [playoffs, setPlayoffs] = useState<"NONE" | "FINAL" | "SEMIS">("SEMIS");
  const [advance, setAdvance] = useState(2);
  /** Group rounds before the knockouts (1 = the usual single pool stage) */
  const [groupRounds, setGroupRounds2] = useState(1);
  const [later, setLater] = useState<RoundPlan[]>([]);
  const [style, setStyle] = useState<"BRACKET" | "IPL" | "MANUAL">("BRACKET");
  const [assign, setAssign] = useState<"AUTO" | "MANUAL">("AUTO");
  const [names, setNames] = useState<string[]>(() => Array.from({ length: isSeries ? 2 : 8 }, () => ""));
  const [picks, setPicks] = useState<string[]>(() => Array.from({ length: isSeries ? 2 : 8 }, () => ""));
  const [matchFormat, setMatchFormat] = useState("CUSTOM");
  const [box, setBox] = useState(false);
  const [ball, setBall] = useState("TENNIS");
  const gully = ball === "PUFF";

  const n = Math.max(2, Math.min(64, teamCount || 2));
  const poolCount = poolMode === "MULTI" ? pools : 1;
  const poolLabels = Array.from({ length: poolCount }, (_, i) => `Pool ${String.fromCharCode(65 + i)}`);
  const perPool = poolMode === "MULTI" ? `${Math.floor(n / pools)}${n % pools ? `–${Math.ceil(n / pools)}` : ""} teams per pool` : "";
  const tooFew = poolMode === "MULTI" && n < pools * 2;
  const multiRound = poolMode === "MULTI" && groupRounds > 1;
  const plan: RoundPlan[] = [{ pools, advance }, ...later.slice(0, groupRounds - 1)];
  const breakdown = multiRound ? planBreakdown(n, plan) : null;
  const tooMany = (poolMode === "MULTI" && !multiRound && pools * advance > 16) || (poolMode === "KNOCKOUT" && n > 16);
  const blocked = tooFew || tooMany || !!breakdown?.error;

  /** Suggested later rounds: halve the teams each round, pools of 4–8. */
  const suggest = (count: number, r: number, firstPools: number, firstAdvance: number) => {
    const out: RoundPlan[] = [];
    let teamsLeft = firstPools * firstAdvance;
    for (let i = 1; i < r; i++) {
      const last = i === r - 1;
      const p = teamsLeft >= 16 ? 2 : teamsLeft >= 8 ? 2 : 1;
      const per = Math.floor(teamsLeft / p);
      const a = last ? (p === 1 ? Math.min(4, per - 1) : 2) : Math.max(1, Math.min(4, Math.floor(per / 2)));
      out.push({ pools: p, advance: a });
      teamsLeft = p * a;
    }
    return out;
  };
  const setGroupRounds = (r: number) => {
    setGroupRounds2(r);
    if (r > 1) {
      // Good starting point for the first round too (16 teams: 4 pools, top 2 · 32 teams: 4 pools, top 4)
      const fp = n >= 24 ? 4 : n >= 12 ? 4 : 2;
      const fa = Math.max(1, Math.min(4, Math.floor(n / fp / 2)));
      setPools(fp);
      setAdvance(fa);
      setLater(suggest(n, r, fp, fa));
    }
  };
  const setLaterRound = (i: number, patch: Partial<RoundPlan>) => setLater((cur) => cur.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const resize = (count: number) => {
    setTeamCount(count);
    const c = Math.max(2, Math.min(64, count || 2));
    setNames((cur) => Array.from({ length: c }, (_, i) => cur[i] ?? ""));
    setPicks((cur) => Array.from({ length: c }, (_, i) => cur[i] ?? ""));
  };

  // Which engine format this maps to
  const format = useMemo(() => {
    if (poolMode === "SERIES") return seriesKind === "BILATERAL" ? "FRIENDLY_SERIES" : "GROUP_STAGE_KNOCKOUT";
    if (poolMode === "KNOCKOUT") return "KNOCKOUT";
    if (poolMode === "MULTI") return "GROUP_STAGE_KNOCKOUT";
    if (playoffs !== "NONE") return "GROUP_STAGE_KNOCKOUT";
    return rounds === 2 ? "DOUBLE_ROUND_ROBIN" : "SINGLE_ROUND_ROBIN";
  }, [poolMode, playoffs, rounds, seriesKind]);
  const advancing = poolMode === "SERIES" ? 2 : poolMode === "MULTI" ? advance : playoffs === "SEMIS" ? 4 : 2;
  const qualifiers = multiRound && breakdown ? breakdown.knockout : poolMode === "MULTI" ? pools * advance : advancing;
  const hasPlayoffs = format === "GROUP_STAGE_KNOCKOUT" && poolMode !== "SERIES";
  const pickSeries = (k: "BILATERAL" | "TRI" | "QUAD") => {
    setSeriesKind(k);
    resize(k === "BILATERAL" ? 2 : k === "TRI" ? 3 : 4);
  };
  const playoffStyle = !hasPlayoffs ? "BRACKET" : style === "IPL" && qualifiers !== 4 ? "BRACKET" : style;

  if (clubs.length === 0) {
    return (
      <div className="p-4">
        <div className="metal-card p-5 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-pitch/10 text-pitch-deep">
            <Shield size={26} />
          </span>
          <p className="mt-3 text-[17px] font-bold text-ink">Create your club first</p>
          <p className="mt-1 text-[14px] text-steel-500">Every tournament is run by a club. Make your club, then create the tournament in its name.</p>
          <Link href="/clubs/new?next=/leagues/new" className="btn-primary mt-4 w-full">
            Create club
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4 p-4 pb-8">
      <input type="hidden" name="clubId" value={clubId} />
      <input type="hidden" name="format" value={format} />
      <input type="hidden" name="groupCount" value={format === "GROUP_STAGE_KNOCKOUT" ? poolCount : 1} />
      <input type="hidden" name="teamsAdvancingPerGroup" value={advancing} />
      <input type="hidden" name="playoffStyle" value={playoffStyle} />
      <input type="hidden" name="poolAssign" value={assign} />
      <input type="hidden" name="roundsPlan" value={multiRound ? JSON.stringify(plan) : ""} />
      <input type="hidden" name="seriesType" value={poolMode === "SERIES" ? seriesKind : ""} />
      <input type="hidden" name="seriesLength" value={poolMode === "SERIES" && seriesKind === "BILATERAL" ? bestOf : ""} />

      <section className="metal-card space-y-3 p-4">
        <span className="label">Club</span>
        {clubs.length > 1 ? (
          <select value={clubId} onChange={(e) => setClubId(e.target.value)} className={sel} aria-label="Hosting club">
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        ) : (
          <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <Shield size={18} className="text-pitch-deep" /> {club?.name}
          </p>
        )}
        <p className="text-[12px] text-steel-500">{isSeries ? "The series" : "The tournament"} is created in the club&apos;s name. The club owner can edit or reset any match.</p>
      </section>

      <section className="metal-card space-y-3 p-4">
        <span className="label">{isSeries ? "Series" : "Tournament"}</span>
        <input name="title" required minLength={3} placeholder={isSeries ? "Series name, e.g. Lions v Tigers T20 Series" : "Tournament name"} className="field" aria-label={isSeries ? "Series name" : "Tournament name"} />
        <div className="grid grid-cols-2 gap-2">
          <input name="city" required defaultValue={club?.city ?? ""} key={club?.id} placeholder="City" className="field" aria-label="City" />
          <input name="venue" placeholder="Ground (optional)" className="field" aria-label="Ground" />
        </div>
        <select name="ballType" value={ball} onChange={(e) => { setBall(e.target.value); if (e.target.value === "PUFF") setMatchFormat("CUSTOM"); }} className={sel} aria-label="Ball type">
          <option value="TENNIS">Tennis ball</option>
          <option value="TAPE">Tape ball</option>
          <option value="HARD_TENNIS">Hard tennis</option>
          <option value="LEATHER">Leather (hard ball)</option>
          <option value="RUBBER">Rubber ball</option>
          <option value="PUFF">Puff ball (gully rules)</option>
        </select>
      </section>

      <section className="metal-card space-y-3 p-4">
        <span className="label">{isSeries ? "Series type" : "Teams and pools"}</span>
        <label className={`block text-[13px] font-semibold text-steel-500 ${isSeries ? "hidden" : ""}`}>
          Number of teams
          <input type="number" name="teamCount" min={2} max={64} value={teamCount} readOnly={poolMode === "SERIES"} onChange={(e) => resize(Number(e.target.value))} className="field mt-1 read-only:opacity-60" />
        </label>

        <div className={`grid grid-cols-3 gap-2 ${isSeries ? "hidden" : ""}`}>
          <Chip on={poolMode === "SINGLE"} onClick={() => setPoolMode("SINGLE")}>Single pool</Chip>
          <Chip on={poolMode === "MULTI"} onClick={() => setPoolMode("MULTI")}>Multi pool</Chip>
          <Chip on={poolMode === "KNOCKOUT"} onClick={() => setPoolMode("KNOCKOUT")}>Knockout</Chip>
        </div>

        {poolMode === "SERIES" && (
          <div className="space-y-3 rounded-xl bg-canvas p-3">
            <div className="grid grid-cols-3 gap-2">
              <Chip on={seriesKind === "BILATERAL"} onClick={() => pickSeries("BILATERAL")}>2 teams</Chip>
              <Chip on={seriesKind === "TRI"} onClick={() => pickSeries("TRI")}>Tri-series</Chip>
              <Chip on={seriesKind === "QUAD"} onClick={() => pickSeries("QUAD")}>4 teams</Chip>
            </div>
            {seriesKind === "BILATERAL" ? (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {([3, 5, 7] as const).map((b) => (
                    <Chip key={b} on={bestOf === b} onClick={() => setBestOf(b)}>
                      Best of {b}
                    </Chip>
                  ))}
                </div>
                <p className="text-[12px] leading-relaxed text-steel-500">
                  {bestOf} matches, hosts take turns. The first team to {Math.floor(bestOf / 2) + 1} wins takes the series; any matches left are still played (dead rubbers). A tie decided by a Super Over counts as a win. Ties without one and no results count for nobody. Equal wins at the end: series drawn.
                </p>
              </>
            ) : (
              <p className="text-[12px] leading-relaxed text-steel-500">
                Every team plays every other team twice ({seriesKind === "TRI" ? 6 : 12} matches). Points: win 2, tie or no result 1. The top two on the table play the final; net run rate breaks a tie on points.
              </p>
            )}
          </div>
        )}

        {poolMode === "SINGLE" && (
          <div className="space-y-3 rounded-xl bg-canvas p-3">
            <p className="text-[13px] text-steel-500">Every team plays every other team.</p>
            <div className="grid grid-cols-2 gap-2">
              <Chip on={rounds === 1} onClick={() => setRounds(1)}>Play once</Chip>
              <Chip on={rounds === 2} onClick={() => { setRounds(2); setPlayoffs("NONE"); }}>Play twice</Chip>
            </div>
            <p className="text-[13px] font-semibold text-steel-500">After the league</p>
            <div className="grid grid-cols-3 gap-2">
              <Chip on={playoffs === "NONE"} onClick={() => setPlayoffs("NONE")}>Top of table wins</Chip>
              <Chip on={playoffs === "FINAL"} onClick={() => { setPlayoffs("FINAL"); setRounds(1); }}>Top 2 final</Chip>
              <Chip on={playoffs === "SEMIS"} onClick={() => { setPlayoffs("SEMIS"); setRounds(1); }}>Top 4 semis</Chip>
            </div>
          </div>
        )}

        {poolMode === "MULTI" && (
          <div className="space-y-3 rounded-xl bg-canvas p-3">
            <p className="text-[13px] font-semibold text-steel-500">Group rounds before the knockouts</p>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((r) => (
                <Chip key={r} on={groupRounds === r} onClick={() => setGroupRounds(r)}>
                  {r} round{r === 1 ? "" : "s"}
                </Chip>
              ))}
            </div>
            {multiRound && <p className="text-[13px] font-bold text-ink">Round 1</p>}
            <p className="text-[13px] font-semibold text-steel-500">How many pools?</p>
            <div className="grid grid-cols-5 gap-2">
              {POOL_CHOICES.map((p) => (
                <Chip key={p} on={pools === p} onClick={() => setPools(p)}>
                  {p}
                </Chip>
              ))}
            </div>
            <p className="text-[13px] font-semibold text-steel-500">Teams that go through from each pool</p>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 4].map((a) => (
                <Chip key={a} on={advance === a} onClick={() => setAdvance(a)}>
                  Top {a}
                </Chip>
              ))}
            </div>
            {multiRound &&
              later.slice(0, groupRounds - 1).map((r, i) => (
                <div key={i} className="space-y-2 border-t border-black/[0.06] pt-3">
                  <p className="text-[13px] font-bold text-ink">Round {i + 2}</p>
                  <p className="text-[12px] font-semibold text-steel-500">Pools</p>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((p) => (
                      <Chip key={p} on={r.pools === p} onClick={() => setLaterRound(i, { pools: p })}>
                        {p}
                      </Chip>
                    ))}
                  </div>
                  <p className="text-[12px] font-semibold text-steel-500">Go through from each pool</p>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((a) => (
                      <Chip key={a} on={r.advance === a} onClick={() => setLaterRound(i, { advance: a })}>
                        Top {a}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
            {breakdown ? (
              <div className={`rounded-xl p-3 text-[13px] ${breakdown.error ? "bg-leather/10 font-semibold text-leather" : "bg-white text-steel-700"}`}>
                {breakdown.error ?? (
                  <>
                    {breakdown.lines.map((l) => (
                      <p key={l.round}>
                        <b className="text-ink">Round {l.round}:</b> {l.teams} teams · {l.pools} pool{l.pools === 1 ? "" : "s"} of {l.perPool} · top {l.advance} → {l.through}
                      </p>
                    ))}
                    <p>
                      <b className="text-ink">Knockouts:</b> {breakdown.knockout} teams{breakdown.knockout === 4 ? " · semi-finals and final" : breakdown.knockout === 2 ? " · final" : breakdown.knockout === 8 ? " · quarter-finals, semi-finals and final" : ""}
                    </p>
                  </>
                )}
              </div>
            ) : (
              <p className={`text-[13px] ${tooFew ? "font-semibold text-leather" : "text-steel-500"}`}>
                {tooFew
                  ? `Each pool needs at least 2 teams: add more teams or pick fewer pools.`
                  : tooMany
                    ? `Knockouts hold up to 16 teams: pick fewer teams going through.`
                    : `${perPool}. ${pools * advance} teams reach the knockouts, then semi-finals and final.`}
              </p>
            )}
          </div>
        )}

        {hasPlayoffs && (
          <div className="space-y-2 rounded-xl bg-canvas p-3">
            <p className="text-[13px] font-semibold text-steel-500">Playoff matches ({qualifiers} teams)</p>
            <div className={`grid gap-2 ${qualifiers === 4 ? "grid-cols-3" : "grid-cols-2"}`}>
              <Chip on={playoffStyle === "BRACKET"} onClick={() => setStyle("BRACKET")}>{qualifiers === 2 ? "Final" : qualifiers === 4 ? "Semis + final" : "Knockout + final"}</Chip>
              {qualifiers === 4 && (
                <Chip on={playoffStyle === "IPL"} onClick={() => setStyle("IPL")}>
                  Qualifier + Eliminator
                </Chip>
              )}
              <Chip on={playoffStyle === "MANUAL"} onClick={() => setStyle("MANUAL")}>Set by hand</Chip>
            </div>
            <p className="text-[12px] leading-relaxed text-steel-500">
              {playoffStyle === "IPL"
                ? "Qualifier 1: 1st v 2nd, the winner goes to the final. Eliminator: 3rd v 4th, the loser is out. Qualifier 2: loser of Q1 v winner of the Eliminator, the winner goes to the final."
                : playoffStyle === "MANUAL"
                  ? "No playoff matches are made for you. In Manage, add each match and pick its type: group match, qualifier, eliminator, semi-final or final."
                  : qualifiers === 4
                    ? "Semi-final 1: 1st v 4th, semi-final 2: 2nd v 3rd (ICC cross-over with pools), winners play the final."
                    : "The qualifiers are seeded into a knockout bracket that ends in the final."}
            </p>
          </div>
        )}

        {poolMode === "KNOCKOUT" && <p className={`rounded-xl bg-canvas p-3 text-[13px] ${n > 16 ? "font-semibold text-leather" : "text-steel-500"}`}>{n > 16 ? "Knockout brackets hold up to 16 teams. " : ""}Lose once and you are out. Byes are added automatically when the number of teams is not a power of 2.</p>}
      </section>

      <section className="metal-card space-y-3 p-4">
        <div className="flex items-center justify-between">
          <span className="label">Team names</span>
          <span className="text-[12px] text-steel-500">Optional, you can add later</span>
        </div>
        {poolMode === "MULTI" && (
          <div className="grid grid-cols-2 gap-2">
            <Chip on={assign === "AUTO"} onClick={() => setAssign("AUTO")}>
              <span className="flex items-center justify-center gap-1.5"><Shuffle size={15} /> Auto pools</span>
            </Chip>
            <Chip on={assign === "MANUAL"} onClick={() => setAssign("MANUAL")}>
              <span className="flex items-center justify-center gap-1.5"><Hand size={15} /> Choose pools</span>
            </Chip>
          </div>
        )}
        <ol className="space-y-2">
          {names.map((v, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-6 text-right text-[13px] font-semibold tabular text-steel-500">{i + 1}</span>
              <input
                name="teamName"
                value={v}
                onChange={(e) => setNames((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={`Team ${i + 1} name`}
                maxLength={60}
                className="field !py-2.5"
                aria-label={`Team ${i + 1} name`}
              />
              {poolMode === "MULTI" && assign === "MANUAL" ? (
                <select
                  name="teamPool"
                  value={picks[i] ?? ""}
                  onChange={(e) => setPicks((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))}
                  className="w-[96px] shrink-0 rounded-xl border border-black/15 bg-white px-2 py-2.5 text-[13px]"
                  aria-label={`Pool for team ${i + 1}`}
                >
                  <option value="">Auto</option>
                  {poolLabels.map((p, pi) => (
                    <option key={p} value={pi}>
                      {p}
                    </option>
                  ))}
                </select>
              ) : (
                <input type="hidden" name="teamPool" value="" />
              )}
            </li>
          ))}
        </ol>
        {poolMode === "MULTI" && <p className="text-[12px] text-steel-500">{assign === "AUTO" ? "Teams are spread evenly over the pools at random. You can still move a team before fixtures are made." : "Teams left on Auto are spread over the pools that have space."}</p>}
      </section>

      <section className="metal-card space-y-3 p-4">
        <span className="label">Match rules</span>
        <div className={`grid grid-cols-4 gap-2 ${gully ? "hidden" : ""}`}>
          {["T10", "T20", "ODI", "CUSTOM"].map((m) => (
            <button type="button" key={m} onClick={() => setMatchFormat(m)} className={`rounded-xl border py-2.5 text-[13px] font-semibold ${matchFormat === m ? "border-pitch bg-pitch/15 text-pitch" : "border-black/10"}`}>
              {m === "CUSTOM" ? "Custom" : m}
            </button>
          ))}
        </div>
        <input type="hidden" name="matchFormat" value={matchFormat} />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12px] text-steel-500">
            Overs per innings
            <input name="oversPerInnings" type="number" min={1} max={50} defaultValue={8} key={gully ? "g" : "n"} disabled={matchFormat !== "CUSTOM"} className="field mt-1 disabled:opacity-40" />
          </label>
          <label className="text-[12px] text-steel-500">
            Max overs / bowler
            <input name="maxOversPerBowler" type="number" min={0} max={50} defaultValue={2} className="field mt-1" />
          </label>
          <label className="text-[12px] text-steel-500">
            Players per side
            <input name="playersPerSide" type="number" min={2} max={15} defaultValue={gully ? 6 : 11} key={gully ? "g" : "n"} className="field mt-1" />
          </label>
          {gully ? (
            <input type="hidden" name="powerplayOvers" value={0} />
          ) : (
            <label className="text-[12px] text-steel-500">
              Powerplay overs
              <input name="powerplayOvers" type="number" min={0} max={20} defaultValue={2} className="field mt-1" />
            </label>
          )}
        </div>
        {matchFormat !== "CUSTOM" && <input type="hidden" name="oversPerInnings" value={matchFormat === "T10" ? 10 : matchFormat === "T20" ? 20 : 50} />}
      </section>

      {gully && (
        <section className="metal-card space-y-2 p-4">
          <span className="label">Gully rules (puff ball)</span>
          <input type="hidden" name="wideRuns" value={1} />
          <input type="hidden" name="noBallRuns" value={1} />
          <input type="hidden" name="minusRunsPerWicket" value={0} />
          <ul className="list-disc space-y-1 pl-5 text-[13px] text-steel-700">
            <li>One batter at a time</li>
            <li>A touch off the bat is 1 run</li>
            <li>Four is allowed, six is out</li>
            <li>One-hand catch off the wall and hitting the body are out</li>
            <li>Wides and no-balls give 1 run, no free hit, no byes or leg byes</li>
          </ul>
          <p className="text-[11px] text-steel-500">Every match in this {isSeries ? "series" : "tournament"} is scored with these rules. Points: win 2, tie or no result 1, loss 0.</p>
        </section>
      )}
      {!gully && (
      <section className="metal-card space-y-3 p-4">
        <span className="label">Extras & local rules</span>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12px] text-steel-500">
            Wide runs
            <input name="wideRuns" type="number" min={0} max={5} defaultValue={1} className="field mt-1" />
          </label>
          <label className="text-[12px] text-steel-500">
            No-ball runs
            <input name="noBallRuns" type="number" min={0} max={5} defaultValue={1} className="field mt-1" />
          </label>
          <label className="text-[12px] text-steel-500">
            Minus runs / wicket
            <input name="minusRunsPerWicket" type="number" min={0} max={10} defaultValue={0} className="field mt-1" />
          </label>
          {box && (
            <label className="text-[12px] text-steel-500">
              Direct boundary runs
              <input name="directBoundaryRuns" type="number" min={0} max={6} defaultValue={2} className="field mt-1" />
            </label>
          )}
        </div>
        <label className="flex items-center justify-between py-1 text-[15px]">
          Free hit after no-ball <input type="checkbox" name="freeHit" defaultChecked className="h-5 w-5 accent-emerald-500" />
        </label>
        <label className="flex items-center justify-between py-1 text-[15px]">
          Box cricket direct boundaries <input type="checkbox" name="boxCricket" checked={box} onChange={(e) => setBox(e.target.checked)} className="h-5 w-5 accent-emerald-500" />
        </label>
        <label className="flex items-center justify-between py-1 text-[15px]">
          Net catch is out <input type="checkbox" name="netCatch" className="h-5 w-5 accent-emerald-500" />
        </label>
        <p className="text-[11px] text-steel-500">Points: win 2, tie or no result 1, loss 0. Teams level on points are split by Net Run Rate (ICC method).</p>
      </section>
      )}

      {state?.error && <p className="rounded-xl bg-leather/10 px-3 py-2 text-[13px] text-leather">{state.error}</p>}
      <button disabled={pending || blocked} className="btn-primary w-full disabled:opacity-50">
        {pending ? "Creating…" : isSeries ? "Create series" : "Create tournament"}
      </button>
    </form>
  );
}
