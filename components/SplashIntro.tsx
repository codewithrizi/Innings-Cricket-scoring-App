"use client";

import { useEffect, useState } from "react";

/**
 * Start-up moment: a cherry ball swings in, knocks the middle stump back,
 * the bails fly, and the Innings mark rises out of the floodlight flash.
 * Plays once per app session; tap to skip; reduced-motion users get a short fade.
 */
export default function SplashIntro() {
  const [phase, setPhase] = useState<"show" | "leaving" | "gone">("show");

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem("innings:splash") === "1";
      sessionStorage.setItem("innings:splash", "1");
    } catch {
      /* ignore */
    }
    if (seen) {
      setPhase("gone");
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setPhase("leaving"), reduce ? 700 : 4900);
    const t2 = setTimeout(() => setPhase("gone"), reduce ? 1000 : 5400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div
      className={`innings-splash ${phase === "leaving" ? "is-leaving" : ""}`}
      role="presentation"
      onClick={() => setPhase("leaving")}
      onAnimationEnd={(e) => {
        if (e.animationName === "splash-out") setPhase("gone");
      }}
    >
      <div className="splash-flood splash-flood-l" />
      <div className="splash-flood splash-flood-r" />

      <svg className="splash-scene" viewBox="0 0 320 320" aria-hidden>
        <defs>
          <radialGradient id="sp-ball" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FF8A9B" />
            <stop offset="45%" stopColor="#C81E3A" />
            <stop offset="100%" stopColor="#5E0A1A" />
          </radialGradient>
          <linearGradient id="sp-stump" x1="0" x2="1">
            <stop offset="0%" stopColor="#8C95C4" />
            <stop offset="45%" stopColor="#F4F6FF" />
            <stop offset="100%" stopColor="#6B74A6" />
          </linearGradient>
          <linearGradient id="sp-trail" x1="0" x2="1">
            <stop offset="0%" stopColor="#E2364F" stopOpacity="0" />
            <stop offset="100%" stopColor="#FFB3BE" stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* crease line */}
        <rect className="sp-crease" x="70" y="246" width="180" height="3" rx="1.5" fill="#FFFFFF" opacity="0.5" />

        {/* stumps */}
        <g className="sp-stumps">
          <rect className="sp-stump sp-s1" x="128" y="140" width="12" height="106" rx="6" fill="url(#sp-stump)" />
          <g className="sp-s2-pivot">
            <rect className="sp-stump sp-s2" x="154" y="140" width="12" height="106" rx="6" fill="url(#sp-stump)" />
          </g>
          <rect className="sp-stump sp-s3" x="180" y="140" width="12" height="106" rx="6" fill="url(#sp-stump)" />
          <rect className="sp-bail sp-bail-l" x="126" y="132" width="40" height="7" rx="3.5" fill="#FFDB85" />
          <rect className="sp-bail sp-bail-r" x="154" y="132" width="40" height="7" rx="3.5" fill="#FFDB85" />
        </g>

        {/* impact flash */}
        <circle className="sp-burst" cx="160" cy="196" r="20" fill="none" stroke="#FFDB85" strokeWidth="3" />
        <circle className="sp-burst sp-burst-2" cx="160" cy="196" r="20" fill="none" stroke="#FF7AC6" strokeWidth="2" />
        <circle className="sp-glow" cx="160" cy="196" r="34" fill="#FFE7A3" />
        {/* wood splinters + dust */}
        {[
          [-70, -60, 0], [-40, -90, 20], [10, -100, 40], [55, -80, 60], [80, -40, 80],
          [-85, -20, 100], [35, -110, 120], [-20, -70, 140], [70, -95, 160], [-60, -100, 180],
        ].map(([dx, dy, d], i) => (
          <rect
            key={i}
            className="sp-chip"
            x="157"
            y="192"
            width={i % 3 === 0 ? 3 : 2}
            height={i % 2 === 0 ? 9 : 6}
            rx="1"
            fill={i % 2 === 0 ? "#F4F6FF" : "#FFDB85"}
            style={{ ["--dx" as string]: `${dx}px`, ["--dy" as string]: `${dy}px`, ["--r" as string]: `${d * 3}deg` }}
          />
        ))}
        {[-46, -24, 0, 24, 46].map((dx, i) => (
          <circle key={`d${i}`} className="sp-dust" cx={160 + dx} cy="246" r={6 + (i % 2) * 3} fill="#C2C8EA" style={{ ["--dx" as string]: `${dx * 0.8}px` }} />
        ))}

        {/* ball + trail */}
        <g className="sp-ball-path">
          <rect className="sp-trail" x="-96" y="-5" width="90" height="10" rx="5" fill="url(#sp-trail)" />
          <g className="sp-ball-spin">
            <circle r="15" fill="url(#sp-ball)" />
            <path d="M-11 -10 C -3 -3, 3 3, 11 10" stroke="#FFE3E8" strokeWidth="1.6" strokeDasharray="2 2.4" fill="none" />
            <path d="M-13 -6 C -5 1, 1 7, 7 13" stroke="#FFE3E8" strokeWidth="1.2" strokeDasharray="2 2.4" fill="none" opacity="0.7" />
          </g>
        </g>
      </svg>

      <div className="splash-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={92} height={92} className="splash-logo" />
        <div className="splash-word display">Innings</div>
        <div className="splash-tag">Every ball, called live</div>
      </div>
      <div className="splash-owner">Made with <span style={{ color: "#FF5A6E" }}>♥</span> by <b>codewithrizi</b></div>

      <style>{`
        .innings-splash {
          position: fixed; inset: 0; z-index: 100;
          display: flex; align-items: center; justify-content: center;
          background: radial-gradient(80% 60% at 50% 40%, #1F3A61 0%, #0E1E33 72%);
          overflow: hidden;
          animation: splash-in 200ms ease-out both;
        }
        .innings-splash.is-leaving { animation: splash-out 400ms ease-in forwards; }
        @keyframes splash-in { from { opacity: 0 } to { opacity: 1 } }
        @keyframes splash-out { to { opacity: 0; transform: scale(1.04); visibility: hidden } }

        .splash-flood { position: absolute; top: -20%; width: 70%; height: 70%; border-radius: 50%; filter: blur(40px); opacity: 0; animation: flood 1.8s ease-out 0.1s forwards; }
        .splash-flood-l { left: -25%; background: rgba(210, 225, 255, 0.16); }
        .splash-flood-r { right: -25%; background: rgba(140, 170, 255, 0.24); animation-delay: 0.25s; }
        @keyframes flood { to { opacity: 1 } }

        .splash-scene { position: absolute; width: min(86vw, 380px); height: auto; animation: scene-shake 420ms ease-out 2.15s, scene-away 520ms ease-in 3.35s forwards; }
        @keyframes scene-shake { 0%,100% { transform: translate(0,0) } 15% { transform: translate(-7px, 3px) } 30% { transform: translate(6px, -4px) } 45% { transform: translate(-5px, 2px) } 60% { transform: translate(4px, -2px) } 80% { transform: translate(-2px, 1px) } }
        @keyframes scene-away { to { opacity: 0; transform: translateY(-30px) scale(0.9) } }

        .sp-crease { transform-origin: 160px 247px; transform: scaleX(0); animation: grow-x 600ms ease-out 0.1s forwards; }
        @keyframes grow-x { to { transform: scaleX(1) } }

        .sp-stump { transform-box: fill-box; transform-origin: 50% 100%; transform: scaleY(0); animation: rise 620ms cubic-bezier(.2,.9,.3,1.25) forwards; }
        .sp-s1 { animation-delay: 0.3s } .sp-s2 { animation-delay: 0.45s } .sp-s3 { animation-delay: 0.6s }
        @keyframes rise { to { transform: scaleY(1) } }
        .sp-s1, .sp-s3 { animation: rise 620ms cubic-bezier(.2,.9,.3,1.25) forwards, wobble 500ms ease-out 2.18s; }
        .sp-s1 { animation-delay: 0.3s, 2.18s } .sp-s3 { animation-delay: 0.6s, 2.18s }
        @keyframes wobble { 0%,100% { transform: scaleY(1) rotate(0) } 30% { transform: scaleY(1) rotate(-3deg) } 60% { transform: scaleY(1) rotate(2deg) } }

        .sp-s2-pivot { transform-box: fill-box; transform-origin: 50% 100%; animation: knock 900ms cubic-bezier(.25,1.5,.45,1) 2.15s forwards; }
        @keyframes knock { 0% { transform: rotate(0) } 100% { transform: rotate(24deg) } }

        .sp-bail { transform-box: fill-box; transform-origin: 50% 50%; opacity: 0; }
        .sp-bail-l { animation: bail-in 360ms ease-out 1.0s forwards, fly-l 1500ms cubic-bezier(.25,.6,.4,1) 2.15s forwards; }
        .sp-bail-r { animation: bail-in 360ms ease-out 1.1s forwards, fly-r 1600ms cubic-bezier(.25,.6,.4,1) 2.15s forwards; }
        @keyframes bail-in { from { opacity: 0; transform: translateY(-14px) } to { opacity: 1; transform: none } }
        @keyframes fly-l {
          0% { opacity: 1; transform: translate(0,0) rotate(0) }
          40% { opacity: 1; transform: translate(-46px, -130px) rotate(-260deg) }
          100% { opacity: 0; transform: translate(-96px, 40px) rotate(-620deg) }
        }
        @keyframes fly-r {
          0% { opacity: 1; transform: translate(0,0) rotate(0) }
          40% { opacity: 1; transform: translate(54px, -118px) rotate(300deg) }
          100% { opacity: 0; transform: translate(110px, 50px) rotate(700deg) }
        }

        .sp-ball-path { opacity: 0; transform: translate(-40px, 300px); animation: ball-fly 850ms cubic-bezier(.35,0,.75,.6) 1.3s forwards, ball-bounce 700ms ease-out 2.15s forwards; }
        @keyframes ball-fly {
          0% { opacity: 1; transform: translate(-40px, 300px) rotate(-38deg) scale(.8) }
          30% { opacity: 1; transform: translate(30px, 252px) rotate(-32deg) scale(.9) }
          65% { opacity: 1; transform: translate(105px, 214px) rotate(-22deg) scale(1) }
          100% { opacity: 1; transform: translate(160px, 196px) rotate(-14deg) scale(1.08) }
        }
        @keyframes ball-bounce {
          0% { opacity: 1; transform: translate(160px, 196px) rotate(-14deg) scale(1.08) }
          45% { opacity: 1; transform: translate(132px, 232px) rotate(-14deg) scale(1) }
          100% { opacity: 0; transform: translate(96px, 236px) rotate(-14deg) scale(.9) }
        }
        .sp-ball-spin { animation: spin 425ms linear 1.3s 2; }
        @keyframes spin { to { transform: rotate(-360deg) } }
        .sp-trail { opacity: 0; animation: trail-in 300ms ease-out 1.35s forwards, trail-off 250ms ease-out 2.15s forwards; }
        @keyframes trail-in { to { opacity: .95 } }
        @keyframes trail-off { to { opacity: 0 } }

        .sp-burst { transform-box: fill-box; transform-origin: 50% 50%; opacity: 0; animation: burst 900ms ease-out 2.15s forwards; }
        .sp-burst-2 { animation-delay: 2.3s; }
        @keyframes burst { 0% { opacity: 1; transform: scale(0.4) } 100% { opacity: 0; transform: scale(5) } }
        .sp-glow { opacity: 0; filter: blur(10px); transform-box: fill-box; transform-origin: center; animation: glow 700ms ease-out 2.15s forwards; }
        @keyframes glow { 0% { opacity: 0; transform: scale(.3) } 25% { opacity: .85; transform: scale(1.2) } 100% { opacity: 0; transform: scale(2) } }
        .sp-chip { opacity: 0; transform-box: fill-box; transform-origin: center; animation: chip 1100ms cubic-bezier(.2,.7,.4,1) 2.17s forwards; }
        @keyframes chip { 0% { opacity: 1; transform: translate(0,0) rotate(0) } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) rotate(var(--r)) } }
        .sp-dust { opacity: 0; transform-box: fill-box; transform-origin: center; animation: dust 1200ms ease-out 2.2s forwards; }
        @keyframes dust { 0% { opacity: .55; transform: translate(0,0) scale(.4) } 100% { opacity: 0; transform: translate(var(--dx), -18px) scale(2.4) } }

        .splash-brand { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; }
        .splash-logo { border-radius: 22px; opacity: 0; transform: scale(0.6); box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 20px 50px -10px rgba(226,54,79,.55); animation: logo-in 760ms cubic-bezier(.2,1.4,.4,1) 3.5s forwards; }
        @keyframes logo-in { to { opacity: 1; transform: scale(1) } }
        .splash-word { font-size: 44px; font-weight: 800; color: #eef1ff; opacity: 0; transform: translateY(12px); animation: word-in 560ms ease-out 3.85s forwards; }
        .splash-owner { position: absolute; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom, 0px) + 28px); text-align: center; font-size: 12px; letter-spacing: .04em; color: rgba(255,255,255,.55); opacity: 0; animation: word-in 560ms ease-out 4.1s forwards; }
        .splash-tag { font-size: 13px; color: #8c95c4; opacity: 0; animation: word-in 560ms ease-out 4.1s forwards; }
        @keyframes word-in { to { opacity: 1; transform: translateY(0) } }

        @media (prefers-reduced-motion: reduce) {
          .splash-scene, .splash-flood { display: none; }
          .splash-logo, .splash-word, .splash-tag, .splash-owner { animation: word-in 200ms ease-out forwards; transform: none; }
        }
      `}</style>
    </div>
  );
}
