"use client";

import "@fontsource/saira-condensed/700.css";
import "@fontsource/saira-condensed/800.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMatchChannel } from "@/hooks/useMatchChannel";
import { livePoller } from "@/lib/live-poll";
import { replay, scoreboard, formatOvers, type BallRecord, type MatchSetup, type MatchState, type ScoringEvent } from "@/lib/scoring-engine";

/**
 * Live-stream scoreboard (design C, full width at the bottom).
 * Drawn on a fixed 1920×1080 stage and scaled to the browser source, so it looks the
 * same in OBS, Larix or PRISM at 720p or 1080p. Background stays transparent.
 */

interface Snap {
  setup: MatchSetup;
  events: ScoringEvent[];
  sentAt?: number;
  tournament?: { title: string } | null;
}

const GOLD = "linear-gradient(180deg,#F4CE6A,#E3B23C 55%,#B8891D)";
const FIG: React.CSSProperties = { fontFamily: "'Saira Condensed', 'Barlow Condensed', sans-serif", fontWeight: 800 };

function ballStyle(b: BallRecord): React.CSSProperties {
  if (b.isWicket) return { background: "#C8354A", color: "#fff" };
  if (b.isBoundary && b.batRuns === 6) return { background: "#E3B23C", color: "#1a1405" };
  if (b.isBoundary) return { background: "#1F9D6B", color: "#fff" };
  if (b.extra && b.extra !== "NONE") return { background: "rgba(255,255,255,.28)", color: "#fff" };
  return { background: "rgba(255,255,255,.14)", color: "#fff" };
}

function Badge({ short, logo, color }: { short: string; logo?: string; color?: string }) {
  const style: React.CSSProperties = { width: 86, height: 86, borderRadius: "50%", boxShadow: "0 0 0 4px rgba(255,255,255,.18),0 6px 16px rgba(0,0,0,.35)", flexShrink: 0 };
  if (logo && logo.startsWith("https://")) return <img src={logo} alt="" style={{ ...style, objectFit: "cover", background: "#fff" }} />;
  return (
    <span style={{ ...style, display: "flex", alignItems: "center", justifyContent: "center", background: color || "#3B6FD8", ...FIG, fontSize: 28 }}>
      {short.slice(0, 4)}
    </span>
  );
}

/** Runs and wickets of an innings after `legal` legal balls (for "at this stage"). */
function atStage(inn: MatchState["innings"][number], legal: number): { runs: number; wickets: number } {
  let runs = 0;
  let wickets = 0;
  let n = 0;
  for (const b of inn.balls) {
    if (n >= legal) break;
    runs += b.totalRuns;
    if (b.isWicket) wickets++;
    if (b.isLegal) n++;
  }
  return { runs, wickets };
}

export default function OverlayBoard({ matchId }: { matchId: string }) {
  const [snap, setSnap] = useState<Snap | null>(null);
  const [scale, setScale] = useState(1);
  const [tick, setTick] = useState(0);
  const [flash, setFlash] = useState<{ text: string; key: number } | null>(null);
  const lastSeq = useRef<number | null>(null);
  const [series, setSeries] = useState<{ label: string; headline: string | null; matchText: string | null } | null>(null);

  // Series context (refreshed every 30 seconds)
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/live/${matchId}/series`, { cache: "no-store" });
        if (r.ok && alive) setSeries(((await r.json()) as { series: typeof series }).series);
      } catch {}
    };
    void load();
    const t = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [matchId]);

  // Instant updates: the scorer's phone broadcasts every ball over Supabase Realtime.
  const { snapshot: rt } = useMatchChannel(matchId, "spectator");
  useEffect(() => {
    if (!rt) return;
    setSnap((cur) => (cur && (cur.sentAt ?? 0) > rt.sentAt ? cur : { ...rt, tournament: cur?.tournament ?? null }));
  }, [rt]);

  // Backup: read the saved match every 3 seconds (if Realtime is blocked or drops)
  useEffect(() => {
    let alive = true;
    const poller = livePoller(matchId);
    const load = async () => {
      try {
        const d = (await poller.poll()) as Snap | "missing" | null;
        if (!d || d === "missing" || !alive) return;
        setSnap((cur) => (cur && (cur.sentAt ?? 0) > (d.sentAt ?? 0) ? { ...cur, tournament: d.tournament ?? cur.tournament } : d));
      } catch {}
    };
    void load();
    const t = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [matchId]);

  // Scale the 1920-wide stage to the window
  useEffect(() => {
    const fit = () => setScale(window.innerWidth / 1920);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // Rotate the info box every 8 seconds
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 8000);
    return () => clearInterval(t);
  }, []);

  const state = useMemo(() => {
    if (!snap) return null;
    try {
      return replay(snap.setup, snap.events);
    } catch {
      return null;
    }
  }, [snap]);

  const inn = state ? state.innings[state.currentInningsIndex] : null;
  const last = inn?.balls[inn.balls.length - 1];

  // Big flash for 4, 6, wicket (only for balls that arrive while the overlay is open)
  useEffect(() => {
    if (!last) return;
    if (lastSeq.current === null) {
      lastSeq.current = last.sequence;
      return;
    }
    if (last.sequence === lastSeq.current) return;
    lastSeq.current = last.sequence;
    const text = last.isWicket ? "WICKET!" : last.isBoundary && last.batRuns === 6 ? "SIX!" : last.isBoundary && last.batRuns === 4 ? "FOUR!" : null;
    if (text) {
      setFlash({ text, key: last.sequence });
      const t = setTimeout(() => setFlash(null), 3500);
      return () => clearTimeout(t);
    }
  }, [last]);

  if (!state || !inn) return null;
  const sb = scoreboard(state);
  const bpo = state.setup.rules.ballsPerOver;
  const bat = sb.battingTeam;
  const bowl = sb.bowlingTeam;
  const other = state.innings.find((i) => i.battingTeamId === bowl.id && i.number < inn.number && !i.isSuperOver);
  const chasing = inn.target !== null;
  const done = state.phase === "COMPLETED";
  const brk = state.phase === "INNINGS_BREAK";

  // This over: from the summary-style "current over" list
  const overBalls = sb.thisOver.slice(-8);

  const name = (s: string) => s.toUpperCase();
  // Rotating info
  const info: { k: string; v: React.ReactNode }[] = [];
  if (series) {
    info.push({
      k: series.label.toUpperCase(),
      v: (
        <>
          {series.matchText && <span>{series.matchText.toUpperCase()}</span>}
          {series.headline && <span style={{ color: "#E3B23C" }}>{series.headline.toUpperCase()}</span>}
          {!series.matchText && !series.headline && <span>{(snap?.tournament?.title ?? "").toUpperCase()}</span>}
        </>
      ),
    });
  }
  if (inn.legalBalls > 0) info.push({ k: "PARTNERSHIP", v: <><span style={{ ...FIG, fontSize: 38 }}>{sb.partnership.runs}</span><span style={{ opacity: 0.62, fontSize: 22 }}>({sb.partnership.balls} balls)</span></> });
  if (chasing && other && inn.legalBalls > 0) {
    const s = atStage(other, inn.legalBalls);
    info.push({ k: "AT THIS STAGE", v: <>{bowl.name.toUpperCase()} <span style={{ ...FIG, fontSize: 38 }}>{s.runs}/{s.wickets}</span><span style={{ opacity: 0.62, fontSize: 22 }}>after {formatOvers(inn.legalBalls, bpo)}</span></> });
  }
  const prevOver = inn.balls.length ? inn.balls.filter((b) => b.overNumber === (last?.endsOver ? last.overNumber : (last?.overNumber ?? 0) - 1)) : [];
  if (prevOver.length) info.push({ k: "LAST OVER", v: <><span style={{ ...FIG, fontSize: 38 }}>{prevOver.reduce((a, b) => a + b.totalRuns, 0)}</span> RUNS<span style={{ opacity: 0.62, fontSize: 22 }}>· {prevOver.map((b) => b.label).join(" ")}</span></> });
  if (!chasing && inn.legalBalls >= bpo) info.push({ k: "PROJECTED", v: <><span style={{ ...FIG, fontSize: 38 }}>{sb.projected}</span><span style={{ opacity: 0.62, fontSize: 22 }}>at CRR {sb.crr.toFixed(2)}</span></> });
  // Last 5 overs
  const curOverNo = last ? (last.endsOver ? last.overNumber + 1 : last.overNumber) : 0;
  if (curOverNo >= 5) {
    const l5 = inn.balls.filter((b) => b.overNumber >= curOverNo - 5 && b.overNumber < curOverNo);
    info.push({ k: "LAST 5 OVERS", v: <><span style={{ ...FIG, fontSize: 38 }}>{l5.reduce((a, b) => a + b.totalRuns, 0)}/{l5.filter((b) => b.isWicket).length}</span></> });
  }
  // Boundaries this innings
  const fours = inn.balls.filter((b) => b.isBoundary && b.batRuns === 4).length;
  const sixes = inn.balls.filter((b) => b.isBoundary && b.batRuns === 6).length;
  if (fours + sixes > 0) info.push({ k: "BOUNDARIES", v: <><span style={{ ...FIG, fontSize: 38 }}>{fours}</span> FOURS <span style={{ ...FIG, fontSize: 38 }}>{sixes}</span> SIXES</> });
  // Current vs required rate
  if (chasing && sb.required && inn.legalBalls > 0) info.push({ k: "RUN RATE", v: <>CRR <span style={{ ...FIG, fontSize: 38 }}>{sb.crr.toFixed(2)}</span> RRR <span style={{ ...FIG, fontSize: 38 }}>{sb.required.rrr.toFixed(2)}</span></> });
  // A batter close to 50 / 100
  for (const p of [sb.striker, sb.nonStriker]) {
    if (!p) continue;
    const next = p.runs < 50 ? 50 : p.runs < 100 ? 100 : null;
    if (next && next - p.runs <= 10) info.push({ k: next === 50 ? "FIFTY WATCH" : "HUNDRED WATCH", v: <>{name(p.name)} <span style={{ ...FIG, fontSize: 38 }}>{p.runs}</span><span style={{ opacity: 0.62, fontSize: 22 }}>needs {next - p.runs} more</span></> });
  }
  // Bowler of the moment
  if (sb.bowler && sb.bowler.legalBalls > 0) info.push({ k: "BOWLER", v: <>{name(sb.bowler.name)} <span style={{ ...FIG, fontSize: 38 }}>{sb.bowler.wickets}-{sb.bowler.runs}</span><span style={{ opacity: 0.62, fontSize: 22 }}>econ {((sb.bowler.runs / sb.bowler.legalBalls) * bpo).toFixed(2)} · {sb.bowler.dots} dots</span></> });
  if (sb.extrasTotal > 0) info.push({ k: "EXTRAS", v: <span style={{ ...FIG, fontSize: 38 }}>{sb.extrasTotal}</span> });
  const cur = info.length ? info[tick % info.length] : null;

  const bf = (p: typeof sb.striker, star: boolean) =>
    p ? (
      <div>
        {name(p.name)}
        {star && <span style={{ color: "#E3B23C" }}>*</span>}
        <span style={{ ...FIG, fontSize: 38, marginLeft: 8 }}>{p.runs}</span>
        <span style={{ opacity: 0.62, fontSize: 22, marginLeft: 4 }}>({p.balls})</span>
      </div>
    ) : null;

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      <style>{`
        @keyframes ovIn{0%{opacity:0;transform:translateX(-50%) skewX(-8deg) scale(.6)}15%{opacity:1;transform:translateX(-50%) skewX(-8deg) scale(1.08)}25%{transform:translateX(-50%) skewX(-8deg) scale(1)}85%{opacity:1}100%{opacity:0;transform:translateX(-50%) skewX(-8deg) translateY(20px)}}
        @keyframes tickIn{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}
      `}</style>
      <div style={{ position: "absolute", left: 0, bottom: 0, width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "left bottom", fontFamily: "'Manrope Variable', Manrope, sans-serif", color: "#fff" }}>
        <div style={{ position: "absolute", inset: 0, zoom: 0.8 } as React.CSSProperties}>
          {/* Rotating info, top right */}
          {cur && (
            <div key={`${cur.k}-${tick}`} style={{ position: "absolute", right: 56, top: 56, display: "flex", borderRadius: 16, overflow: "hidden", boxShadow: "0 0 0 2px rgba(227,178,60,.85),0 16px 40px rgba(0,0,0,.5)", animation: "tickIn .45s ease-out" }}>
              <span style={{ display: "flex", alignItems: "center", padding: "14px 22px", background: GOLD, color: "#1a1405", fontSize: 22, fontWeight: 800, letterSpacing: 2 }}>{cur.k}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 26px", background: "rgba(4,26,20,.95)", fontSize: 26, fontWeight: 800 }}>{cur.v}</span>
            </div>
          )}

          {/* 4 / 6 / wicket flash */}
          {flash && (
            <div key={flash.key} style={{ position: "absolute", left: "50%", bottom: 300, ...FIG, fontSize: 110, letterSpacing: 10, padding: "0 90px", borderRadius: 18, background: flash.text === "WICKET!" ? "linear-gradient(180deg,#E25668,#C8354A 55%,#8E1F31)" : GOLD, color: flash.text === "WICKET!" ? "#fff" : "#1a1405", boxShadow: "0 0 0 4px #fff3,0 20px 60px rgba(227,178,60,.6)", animation: "ovIn 3.5s ease-out forwards", whiteSpace: "nowrap" }}>
              {flash.text}
            </div>
          )}

          {/* Main panel, full width at the bottom */}
          <div style={{ position: "absolute", left: 0, bottom: 0, width: 2400, boxShadow: "0 -2px 0 #E3B23C,0 -20px 60px rgba(0,0,0,.5)" }}>
            <div style={{ display: "flex", alignItems: "stretch", height: 132 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "0 30px 0 50px", background: "linear-gradient(160deg,#0f4a36 0%,#073024 55%,#041d16 100%)" }}>
                <Badge short={bat.shortName} logo={bat.logoUrl} color={bat.color} />
                <div>
                  <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: 0.3 }}>{name(bat.name)}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: 3, opacity: 0.7 }}>{done ? "FINAL" : brk ? "INNINGS BREAK" : "BATTING"}</div>
                </div>
                <div style={{ ...FIG, fontSize: 100, lineHeight: 1, marginLeft: 26 }}>
                  {sb.runs}
                  <span style={{ fontSize: 54, opacity: 0.72 }}>/{sb.wickets}</span>
                </div>
                <div style={{ ...FIG, fontSize: 40, opacity: 0.85, marginLeft: 4 }}>{sb.overs}</div>
              </div>
              <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 30, padding: "0 46px", background: "rgba(4,26,20,.95)", fontSize: 28, fontWeight: 800 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {bf(sb.striker, true)}
                  {bf(sb.nonStriker, false)}
                </div>
                <div style={{ width: 2, height: 90, background: "linear-gradient(transparent,rgba(227,178,60,.6),transparent)" }} />
                {sb.bowler && (
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: 3, opacity: 0.65 }}>BOWLER</div>
                    {name(sb.bowler.name)}
                    <span style={{ ...FIG, fontSize: 38, marginLeft: 8 }}>
                      {sb.bowler.wickets}-{sb.bowler.runs}
                    </span>
                    <span style={{ opacity: 0.62, fontSize: 22, marginLeft: 4 }}>({formatOvers(sb.bowler.legalBalls, bpo)})</span>
                  </div>
                )}
                <div style={{ width: 2, height: 90, background: "linear-gradient(transparent,rgba(227,178,60,.6),transparent)" }} />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: 3, opacity: 0.65, marginBottom: 8 }}>THIS OVER</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {overBalls.length === 0 ? <span style={{ opacity: 0.5, fontSize: 22 }}>—</span> : overBalls.map((b) => (
                      <span key={b.sequence} style={{ width: 50, height: 50, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", ...FIG, fontSize: b.label.length > 2 ? 18 : 25, boxShadow: "inset 0 -3px 0 rgba(0,0,0,.25)", ...ballStyle(b) }}>
                        {b.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "0 50px 0 30px", background: GOLD, color: "#1a1405" }}>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 2, maxWidth: 220, lineHeight: 1.15 }}>{name(bowl.name)}</div>
                <div style={{ ...FIG, fontSize: 70 }}>{other ? `${other.runs}/${other.wickets}` : "YET TO BAT"}</div>
              </div>
            </div>
            <div style={{ display: "flex", height: 84, background: "rgba(2,16,12,.96)", borderTop: "3px solid #E3B23C", alignItems: "center", justifyContent: "space-between", padding: "0 50px", gap: 30, fontSize: 27, fontWeight: 800 }}>
              {done ? (
                <span style={{ color: "#E3B23C" }}>{state.result?.summary?.toUpperCase() ?? "MATCH OVER"}</span>
              ) : brk ? (
                <span style={{ color: "#E3B23C" }}>INNINGS BREAK{inn.target ? ` · ${inn.revisedTarget ? "REVISED TARGET" : "TARGET"} ${inn.target}` : ""}{inn.maxBalls && !inn.isSuperOver ? ` · ${Math.floor(inn.maxBalls / state.setup.rules.ballsPerOver)} OVERS` : ""}</span>
              ) : chasing && sb.required ? (
                <>
                  <span>
                    <span style={{ color: "#E3B23C" }}>{inn.revisedTarget ? "REVISED TARGET" : "TARGET"}</span>
                    <span style={{ ...FIG, fontSize: 40, marginLeft: 8 }}>{inn.target}</span>
                  </span>
                  <span>
                    NEED<span style={{ ...FIG, fontSize: 40, margin: "0 8px" }}>{sb.required.runs}</span>FROM<span style={{ ...FIG, fontSize: 40, margin: "0 8px" }}>{sb.required.balls}</span>BALLS
                  </span>
                  <span>
                    RRR<span style={{ ...FIG, fontSize: 40, marginLeft: 8 }}>{sb.required.rrr.toFixed(2)}</span>
                  </span>
                  <span style={{ opacity: 0.8 }}>
                    CRR<span style={{ ...FIG, fontSize: 40, marginLeft: 8 }}>{sb.crr.toFixed(2)}</span>
                  </span>
                </>
              ) : (
                <>
                  {snap?.tournament?.title && <span style={{ color: "#E3B23C" }}>{snap.tournament.title.toUpperCase()}</span>}
                  <span>
                    CRR<span style={{ ...FIG, fontSize: 40, marginLeft: 8 }}>{sb.crr.toFixed(2)}</span>
                  </span>
                  {inn.legalBalls >= bpo && (
                    <span>
                      PROJECTED<span style={{ ...FIG, fontSize: 40, marginLeft: 8 }}>{sb.projected}</span>
                    </span>
                  )}
                  <span style={{ opacity: 0.8 }}>
                    {sb.maxOvers} OVERS
                  </span>
                </>
              )}
              {!done && !brk && (
              <>
              <span style={{ opacity: 0.85 }}>
                P'SHIP<span style={{ ...FIG, fontSize: 40, marginLeft: 8 }}>{sb.partnership.runs}</span>
                <span style={{ opacity: 0.62, fontSize: 22, marginLeft: 4 }}>({sb.partnership.balls})</span>
              </span>
              <span style={{ opacity: 0.85 }}>
                EXTRAS<span style={{ ...FIG, fontSize: 40, marginLeft: 8 }}>{sb.extrasTotal}</span>
              </span>
              </>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 18, fontWeight: 800, letterSpacing: 3 }}>
                <img src="/brand/glyph-gold.png" alt="" style={{ height: 34 }} />
                INNINGS
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
