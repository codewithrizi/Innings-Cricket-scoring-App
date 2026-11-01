"use client";

import { useEffect, useState } from "react";
import type { BallRecord, DismissalType } from "@/lib/scoring-engine";

type Fx =
  | { kind: "runs"; runs: number }
  | { kind: "four" }
  | { kind: "six" }
  | { kind: "dot" }
  | { kind: "wide"; runs: number }
  | { kind: "noball"; runs: number }
  | { kind: "bye"; leg: boolean; runs: number }
  | { kind: "wicket"; type: DismissalType };

const OUT_LABEL: Record<DismissalType, string> = {
  BOWLED: "Bowled",
  CAUGHT: "Caught",
  RUN_OUT: "Run out",
  LBW: "LBW",
  STUMPED: "Stumped",
  HIT_WICKET: "Hit wicket",
  RETIRED_OUT: "Retired out",
  RETIRED_HURT: "Retired hurt",
  OBSTRUCTING_FIELD: "Obstructing",
  NET_CATCH: "Net catch",
  BODY_HIT: "Body hit",
  WALL_CATCH: "Wall catch",
  SIX_OUT: "Six = out",
};

export function fxForBall(b: BallRecord): Fx {
  if (b.isWicket && b.dismissal) return { kind: "wicket", type: b.dismissal.type };
  if (b.extra === "WIDE") return { kind: "wide", runs: b.totalRuns };
  if (b.extra === "NO_BALL") return { kind: "noball", runs: b.totalRuns };
  if (b.extra === "BYE" || b.extra === "LEG_BYE") return { kind: "bye", leg: b.extra === "LEG_BYE", runs: b.extraRuns };
  if (b.batRuns === 6) return { kind: "six" };
  if (b.batRuns === 4 && b.isBoundary) return { kind: "four" };
  if (b.batRuns === 0) return { kind: "dot" };
  return { kind: "runs", runs: b.batRuns };
}

/**
 * Full-width celebration over the score band. Re-mounts on every `nonce`, never
 * blocks taps, and respects reduced motion (text only, no movement).
 */
export default function BallFx({ ball, nonce }: { ball: BallRecord | null; nonce: number }) {
  const [shown, setShown] = useState<{ fx: Fx; nonce: number } | null>(null);

  useEffect(() => {
    if (!ball || nonce === 0) return;
    setShown({ fx: fxForBall(ball), nonce });
    const t = setTimeout(() => setShown(null), 1500);
    return () => clearTimeout(t);
  }, [ball, nonce]);

  if (!shown) return null;
  const { fx } = shown;

  return (
    <div key={shown.nonce} className="bfx" aria-hidden>
      {fx.kind === "wicket" && (
        <>
          <div className="bfx-flash bfx-flash-red" />
          <svg className="bfx-stumps" viewBox="0 0 120 120">
            <rect className="bfx-st bfx-st1" x="34" y="34" width="10" height="70" rx="5" />
            <g className="bfx-st2"><rect x="55" y="34" width="10" height="70" rx="5" /></g>
            <rect className="bfx-st bfx-st3" x="76" y="34" width="10" height="70" rx="5" />
            <rect className="bfx-bail bfx-bail-l" x="32" y="27" width="34" height="6" rx="3" />
            <rect className="bfx-bail bfx-bail-r" x="54" y="27" width="34" height="6" rx="3" />
          </svg>
          <div className="bfx-title bfx-red">OUT!</div>
          <div className="bfx-sub">{OUT_LABEL[fx.type]}</div>
        </>
      )}
      {fx.kind === "six" && (
        <>
          <div className="bfx-flash bfx-flash-gold" />
          <div className="bfx-arc"><span className="bfx-ball" /></div>
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className="bfx-spark" style={{ ["--a" as string]: `${i * 30}deg` }} />
          ))}
          <div className="bfx-title bfx-gold">SIX!</div>
          <div className="bfx-sub">Maximum</div>
        </>
      )}
      {fx.kind === "four" && (
        <>
          <div className="bfx-flash bfx-flash-green" />
          <div className="bfx-ground"><span className="bfx-ball bfx-roll" /><span className="bfx-rope" /></div>
          <div className="bfx-title bfx-green">FOUR!</div>
          <div className="bfx-sub">To the rope</div>
        </>
      )}
      {fx.kind === "runs" && (
        <>
          <div className="bfx-pitch">
            {Array.from({ length: fx.runs }).map((_, i) => (
              <span key={i} className="bfx-runner" style={{ animationDelay: `${i * 0.22}s` }} />
            ))}
          </div>
          <div className="bfx-title bfx-white">{fx.runs}</div>
          <div className="bfx-sub">{fx.runs === 1 ? "Run" : "Runs"}</div>
        </>
      )}
      {fx.kind === "dot" && <div className="bfx-dot">Dot ball</div>}
      {fx.kind === "wide" && (
        <>
          <div className="bfx-arms" />
          <div className="bfx-title bfx-blue">WIDE</div>
          <div className="bfx-sub">+{fx.runs}</div>
        </>
      )}
      {fx.kind === "noball" && (
        <>
          <div className="bfx-flash bfx-flash-red" />
          <div className="bfx-title bfx-red">NO BALL</div>
          <div className="bfx-sub">Free hit next · +{fx.runs}</div>
        </>
      )}
      {fx.kind === "bye" && (
        <>
          <div className="bfx-title bfx-white">{fx.leg ? "LEG BYE" : "BYE"}</div>
          <div className="bfx-sub">+{fx.runs}</div>
        </>
      )}

      <style>{`
        .bfx { position: absolute; inset: 0; z-index: 40; pointer-events: none; background: radial-gradient(120% 90% at 50% 45%, rgba(14,30,51,.94), rgba(14,30,51,.86)); display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; animation: bfx-fade 1.5s ease forwards; }
        @keyframes bfx-fade { 0% { opacity: 0 } 8% { opacity: 1 } 78% { opacity: 1 } 100% { opacity: 0 } }
        .bfx-title { font-family: "Barlow Condensed", sans-serif; font-weight: 800; font-size: 64px; line-height: .9; letter-spacing: .01em; transform: scale(.3); animation: bfx-pop .5s cubic-bezier(.2,1.6,.4,1) forwards; text-shadow: 0 4px 24px rgba(0,0,0,.45); }
        .bfx-sub { margin-top: 6px; font-size: 14px; font-weight: 700; color: rgba(255,255,255,.85); opacity: 0; animation: bfx-up .35s ease-out .18s forwards; }
        @keyframes bfx-pop { to { transform: scale(1) } }
        @keyframes bfx-up { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        .bfx-white { color: #fff } .bfx-gold { color: #FFD233 } .bfx-green { color: #3EF09A } .bfx-red { color: #FF5A6E } .bfx-blue { color: #6FB6FF }
        .bfx-flash { position: absolute; inset: 0; opacity: 0; animation: bfx-flash .7s ease-out forwards; }
        .bfx-flash-red { background: radial-gradient(circle at 50% 50%, rgba(226,54,79,.55), rgba(226,54,79,0) 70%) }
        .bfx-flash-gold { background: radial-gradient(circle at 50% 55%, rgba(255,210,51,.55), rgba(255,210,51,0) 70%) }
        .bfx-flash-green { background: radial-gradient(circle at 50% 55%, rgba(43,212,125,.5), rgba(43,212,125,0) 70%) }
        @keyframes bfx-flash { 0% { opacity: 0 } 20% { opacity: 1 } 100% { opacity: 0 } }

        .bfx-ball { position: absolute; width: 16px; height: 16px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ff8a9b, #c81e3a 55%, #5e0a1a); box-shadow: 0 0 12px rgba(255,120,140,.7); }
        .bfx-arc { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
        .bfx-arc .bfx-ball { animation: bfx-arc .9s cubic-bezier(.3,.6,.4,1) forwards; }
        @keyframes bfx-arc { 0% { transform: translate(-150px, 60px) scale(.8) } 50% { transform: translate(-10px, -90px) scale(1.4) } 100% { transform: translate(150px, -40px) scale(.6); opacity: 0 } }
        .bfx-spark { position: absolute; left: 50%; top: 46%; width: 6px; height: 14px; border-radius: 3px; background: #FFD233; opacity: 0; transform: rotate(var(--a)) translateY(0); animation: bfx-spark .8s ease-out .25s forwards; }
        @keyframes bfx-spark { 0% { opacity: 1; transform: rotate(var(--a)) translateY(-10px) } 100% { opacity: 0; transform: rotate(var(--a)) translateY(-110px) } }

        .bfx-ground { position: absolute; left: 0; right: 0; bottom: 18%; height: 20px; }
        .bfx-roll { left: 10%; animation: bfx-roll .7s cubic-bezier(.2,.7,.3,1) forwards; }
        @keyframes bfx-roll { from { left: 8%; transform: rotate(0) } to { left: calc(88% - 16px); transform: rotate(720deg) } }
        .bfx-rope { position: absolute; right: 10%; top: -10px; width: 4px; height: 36px; border-radius: 2px; background: #fff; opacity: .8; animation: bfx-rope .5s ease-out .6s; }
        @keyframes bfx-rope { 50% { transform: scaleY(1.5); background: #3EF09A } }

        .bfx-pitch { position: absolute; left: 22%; right: 22%; bottom: 20%; height: 8px; border-radius: 4px; background: rgba(255,255,255,.15); }
        .bfx-runner { position: absolute; top: -4px; left: 0; width: 16px; height: 16px; border-radius: 50%; background: #5EE6C3; box-shadow: 0 0 10px #5EE6C3; animation: bfx-run .45s ease-in-out forwards; opacity: 0; }
        @keyframes bfx-run { 0% { left: 0; opacity: 1 } 100% { left: calc(100% - 16px); opacity: 1 } }

        .bfx-dot { font-size: 18px; font-weight: 800; color: rgba(255,255,255,.75); padding: 6px 14px; border-radius: 999px; background: rgba(255,255,255,.12); animation: bfx-up .25s ease-out forwards; }
        .bfx-arms { position: absolute; top: 46%; left: 50%; width: 0; height: 6px; border-radius: 3px; background: #6FB6FF; transform: translateX(-50%); animation: bfx-arms .45s ease-out forwards; }
        @keyframes bfx-arms { to { width: 78% } }

        .bfx-stumps { width: 84px; height: 84px; margin-bottom: -4px; }
        .bfx-st, .bfx-st2 rect { fill: #F4F6FF; }
        .bfx-st2 { transform-origin: 60px 104px; animation: bfx-knock .4s cubic-bezier(.3,1.6,.5,1) .1s forwards; }
        @keyframes bfx-knock { to { transform: rotate(16deg) } }
        .bfx-bail { fill: #FFD233; transform-box: fill-box; transform-origin: center; }
        .bfx-bail-l { animation: bfx-bl .7s ease-out .1s forwards; }
        .bfx-bail-r { animation: bfx-br .7s ease-out .1s forwards; }
        @keyframes bfx-bl { to { transform: translate(-36px, -40px) rotate(-240deg); opacity: 0 } }
        @keyframes bfx-br { to { transform: translate(40px, -34px) rotate(260deg); opacity: 0 } }

        @media (prefers-reduced-motion: reduce) {
          .bfx * { animation-duration: 1ms !important; animation-delay: 0s !important; }
          .bfx-arc, .bfx-spark, .bfx-ground, .bfx-pitch, .bfx-arms { display: none; }
        }
      `}</style>
    </div>
  );
}
