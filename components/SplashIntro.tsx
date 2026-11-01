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
    const t1 = setTimeout(() => setPhase("leaving"), reduce ? 700 : 2750);
    const t2 = setTimeout(() => setPhase("gone"), reduce ? 1000 : 3150);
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

      <style>{`
        .innings-splash {
          position: fixed; inset: 0; z-index: 100;
          display: flex; align-items: center; justify-content: center;
          background: radial-gradient(80% 60% at 50% 40%, #18225a 0%, #0a0f24 70%);
          overflow: hidden;
          animation: splash-in 200ms ease-out both;
        }
        .innings-splash.is-leaving { animation: splash-out 400ms ease-in forwards; }
        @keyframes splash-in { from { opacity: 0 } to { opacity: 1 } }
        @keyframes splash-out { to { opacity: 0; transform: scale(1.04); visibility: hidden } }

        .splash-flood { position: absolute; top: -20%; width: 70%; height: 70%; border-radius: 50%; filter: blur(40px); opacity: 0; animation: flood 1.4s ease-out 0.1s forwards; }
        .splash-flood-l { left: -25%; background: rgba(255, 226, 160, 0.22); }
        .splash-flood-r { right: -25%; background: rgba(140, 170, 255, 0.24); animation-delay: 0.25s; }
        @keyframes flood { to { opacity: 1 } }

        .splash-scene { position: absolute; width: min(82vw, 360px); height: auto; animation: scene-away 320ms ease-in 1.32s forwards; }
        @keyframes scene-away { to { opacity: 0; transform: translateY(-24px) scale(0.92) } }

        .sp-crease { transform-origin: 160px 247px; transform: scaleX(0); animation: grow-x 400ms ease-out 0.05s forwards; }
        @keyframes grow-x { to { transform: scaleX(1) } }

        .sp-stump { transform-box: fill-box; transform-origin: 50% 100%; transform: scaleY(0); animation: rise 380ms cubic-bezier(.2,.9,.3,1.3) forwards; }
        .sp-s1 { animation-delay: 0.1s } .sp-s2 { animation-delay: 0.17s } .sp-s3 { animation-delay: 0.24s }
        @keyframes rise { to { transform: scaleY(1) } }

        .sp-s2-pivot { transform-box: fill-box; transform-origin: 50% 100%; animation: knock 420ms cubic-bezier(.3,1.6,.5,1) 0.86s forwards; }
        @keyframes knock { to { transform: rotate(14deg) } }

        .sp-bail { transform-box: fill-box; transform-origin: 50% 50%; opacity: 0; animation: bail-in 200ms ease-out 0.42s forwards; }
        .sp-bail-l { animation: bail-in 200ms ease-out 0.42s forwards, fly-l 700ms cubic-bezier(.2,.7,.4,1) 0.86s forwards; }
        .sp-bail-r { animation: bail-in 200ms ease-out 0.48s forwards, fly-r 760ms cubic-bezier(.2,.7,.4,1) 0.86s forwards; }
        @keyframes bail-in { to { opacity: 1 } }
        @keyframes fly-l { to { transform: translate(-70px, -120px) rotate(-260deg); opacity: 0 } }
        @keyframes fly-r { to { transform: translate(80px, -105px) rotate(320deg); opacity: 0 } }

        .sp-ball-path { opacity: 0; transform: translate(-40px, 300px); animation: ball-fly 380ms cubic-bezier(.45,0,.85,.55) 0.5s forwards, ball-bounce 380ms ease-out 0.88s forwards; }
        @keyframes ball-fly {
          0% { opacity: 1; transform: translate(-40px, 300px) rotate(-38deg) }
          35% { opacity: 1; transform: translate(40px, 246px) rotate(-30deg) }
          70% { opacity: 1; transform: translate(110px, 212px) rotate(-20deg) }
          100% { opacity: 1; transform: translate(160px, 196px) rotate(-14deg) }
        }
        @keyframes ball-bounce { from { opacity: 1; transform: translate(160px, 196px) rotate(-14deg) } to { opacity: 0; transform: translate(128px, 236px) rotate(-14deg) } }
        .sp-ball-spin { animation: spin 380ms linear 0.5s 2; }
        @keyframes spin { to { transform: rotate(-360deg) } }
        .sp-trail { opacity: 0.9; animation: trail-off 200ms ease-out 0.88s forwards; }
        @keyframes trail-off { to { opacity: 0 } }

        .sp-burst { transform-box: fill-box; transform-origin: 50% 50%; opacity: 0; animation: burst 600ms ease-out 0.87s forwards; }
        .sp-burst-2 { animation-delay: 0.95s; }
        @keyframes burst { 0% { opacity: 1; transform: scale(0.4) } 100% { opacity: 0; transform: scale(4) } }

        .splash-brand { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; }
        .splash-logo { border-radius: 22px; opacity: 0; transform: scale(0.6); box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 20px 50px -10px rgba(226,54,79,.55); animation: logo-in 520ms cubic-bezier(.2,1.4,.4,1) 1.62s forwards; }
        @keyframes logo-in { to { opacity: 1; transform: scale(1) } }
        .splash-word { font-size: 44px; font-weight: 800; color: #eef1ff; opacity: 0; transform: translateY(12px); animation: word-in 420ms ease-out 1.84s forwards; }
        .splash-tag { font-size: 13px; color: #8c95c4; opacity: 0; animation: word-in 420ms ease-out 2s forwards; }
        @keyframes word-in { to { opacity: 1; transform: translateY(0) } }

        @media (prefers-reduced-motion: reduce) {
          .splash-scene, .splash-flood { display: none; }
          .splash-logo, .splash-word, .splash-tag { animation: word-in 200ms ease-out forwards; transform: none; }
        }
      `}</style>
    </div>
  );
}
