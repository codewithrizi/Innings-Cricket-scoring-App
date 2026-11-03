"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Start-up moment: a cherry ball swings in, knocks the middle stump back,
 * the bails fly, and the Innings mark rises.
 *
 * Built only from HTML boxes animated with transform + opacity, so the phone's
 * GPU runs it on its own thread: it stays smooth while the page is still loading.
 * (The old SVG version repainted on the main thread and stuttered on mid-range phones.)
 * Plays once per app session; tap to skip; reduced-motion users get a short fade.
 */
export default function SplashIntro() {
  const [phase, setPhase] = useState<"wait" | "play" | "leaving" | "gone">("wait");
  // Low-end phones get a lighter version: fewer particles, no floodlights or shake.
  const [lite, setLite] = useState(true);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Hide the native Android splash as soon as the page is ready to draw.
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap?.isNativePlatform?.()) {
      void import("@capacitor/splash-screen").then((m) => m.SplashScreen.hide({ fadeOutDuration: 150 })).catch(() => undefined);
    }

    // Live-stream overlay (browser source): never show the intro
    if (location.pathname.startsWith("/overlay/")) {
      setPhase("gone");
      return;
    }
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

    // Fit the 320px scene to the screen once (no per-frame layout work).
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const weak = (nav.hardwareConcurrency ?? 4) <= 4 || (nav.deviceMemory ?? 4) <= 4 || !!nav.connection?.saveData;
    setLite(weak);
    const k = Math.min(window.innerWidth * 0.86, 380) / 320;
    stage.current?.style.setProperty("--k", String(k));

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;
    // Start after two frames so hydration work is out of the way before motion begins.
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setPhase("play");
        t1 = setTimeout(() => setPhase("leaving"), reduce ? 700 : 4900);
        t2 = setTimeout(() => setPhase("gone"), reduce ? 1000 : 5400);
      }),
    );
    return () => {
      cancelAnimationFrame(raf);
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
  }, []);

  if (phase === "gone") return null;

  const chips: [number, number, number][] = [
    [-70, -60, 0], [-40, -90, 20], [10, -100, 40], [55, -80, 60], [80, -40, 80],
    [-85, -20, 100], [35, -110, 120], [-20, -70, 140], [70, -95, 160], [-60, -100, 180],
  ];

  return (
    <div
      className={`innings-splash ${lite ? "lite" : ""} ${phase === "play" ? "play" : ""} ${phase === "leaving" ? "play is-leaving" : ""}`}
      role="presentation"
      onClick={() => setPhase("leaving")}
      onAnimationEnd={(e) => {
        if (e.animationName === "splash-out") setPhase("gone");
      }}
    >
      {!lite && (
        <>
          <div className="sf sf-l" />
          <div className="sf sf-r" />
        </>
      )}

      <div className="sp-stage" ref={stage} aria-hidden>
        <div className="sp-shake">
          <div className="sp-crease" />
          <div className="sp-stump sp-s1" />
          <div className="sp-pivot">
            <div className="sp-stump sp-s2" />
          </div>
          <div className="sp-stump sp-s3" />
          <div className="sp-bail sp-bail-l" />
          <div className="sp-bail sp-bail-r" />

          <div className="sp-glow" />
          <div className="sp-burst" />
          <div className="sp-burst sp-burst-2" />
          {(lite ? chips.filter((_, i) => i % 2 === 0) : chips).map(([dx, dy, d], i) => (
            <div
              key={i}
              className="sp-chip"
              style={{
                width: i % 3 === 0 ? 3 : 2,
                height: i % 2 === 0 ? 9 : 6,
                background: i % 2 === 0 ? "#F4F6FF" : "#FFDB85",
                ["--dx" as string]: `${dx}px`,
                ["--dy" as string]: `${dy}px`,
                ["--r" as string]: `${d * 3}deg`,
              }}
            />
          ))}
          {(lite ? [-30, 30] : [-46, -24, 0, 24, 46]).map((dx, i) => (
            <div key={`d${i}`} className="sp-dust" style={{ left: 160 + dx - 9, ["--dx" as string]: `${dx * 0.8}px` }} />
          ))}

          <div className="sp-ball-path">
            <div className="sp-trail" />
            <div className="sp-ball">
              <svg viewBox="-15 -15 30 30" width="30" height="30">
                <path d="M-11 -10 C -3 -3, 3 3, 11 10" stroke="#FFE3E8" strokeWidth="1.6" strokeDasharray="2 2.4" fill="none" />
                <path d="M-13 -6 C -5 1, 1 7, 7 13" stroke="#FFE3E8" strokeWidth="1.2" strokeDasharray="2 2.4" fill="none" opacity="0.7" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      <div className="splash-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={92} height={92} decoding="async" className="splash-logo" />
        <div className="splash-word display">Innings</div>
        <div className="splash-tag">Every ball, called live</div>
      </div>
      <div className="splash-owner">
        Made with <span style={{ color: "#FF5A6E" }}>♥</span> by <b>codewithrizi</b>
      </div>

      <style>{`
        .innings-splash {
          position: fixed; inset: 0; z-index: 100;
          display: flex; align-items: center; justify-content: center;
          background: radial-gradient(80% 60% at 50% 40%, rgb(var(--c-navy-3)) 0%, rgb(var(--c-navy)) 72%);
          overflow: hidden; contain: strict; touch-action: none;
        }
        .sp-ball-path, .sp-ball, .sp-pivot, .sp-bail, .sp-shake, .splash-logo { will-change: transform, opacity; }
        /* Lite: no screen shake, no second ring, no glow layer */
        .lite.play .sp-shake { animation: scene-away 520ms ease-in 3.35s forwards; }
        .lite .sp-burst-2, .lite .sp-glow { display: none; }
        .lite .splash-logo { box-shadow: none; }
        .innings-splash.is-leaving { animation: splash-out 400ms ease-in forwards !important; }
        @keyframes splash-out { to { opacity: 0; transform: scale(1.04); visibility: hidden } }

        /* Floodlights: soft gradients instead of blur filters (filters are expensive on phones) */
        .sf { position: absolute; top: -25%; width: 90%; height: 80%; border-radius: 50%; opacity: 0; }
        .sf-l { left: -35%; background: radial-gradient(closest-side, rgba(210,225,255,.16), rgba(210,225,255,0)); }
        .sf-r { right: -35%; background: radial-gradient(closest-side, rgba(140,170,255,.24), rgba(140,170,255,0)); }
        .play .sf { animation: fade-in 1.8s ease-out .1s forwards; }
        .play .sf-r { animation-delay: .25s; }
        @keyframes fade-in { to { opacity: 1 } }

        .sp-stage { position: absolute; left: 50%; top: 50%; width: 320px; height: 320px; margin: -160px 0 0 -160px; transform: scale(var(--k, 1)); }
        .sp-shake { position: absolute; inset: 0; }
        .play .sp-shake { animation: shake 420ms ease-out 2.15s, scene-away 520ms ease-in 3.35s forwards; }
        @keyframes shake { 0%,100% { transform: translate(0,0) } 15% { transform: translate(-7px,3px) } 30% { transform: translate(6px,-4px) } 45% { transform: translate(-5px,2px) } 60% { transform: translate(4px,-2px) } 80% { transform: translate(-2px,1px) } }
        @keyframes scene-away { to { opacity: 0; transform: translateY(-30px) scale(.9) } }

        .sp-stage div { position: absolute; }
        .sp-crease { left: 70px; top: 246px; width: 180px; height: 3px; border-radius: 2px; background: rgba(255,255,255,.5); transform: scaleX(0); }
        .play .sp-crease { animation: grow-x 600ms ease-out .1s forwards; }
        @keyframes grow-x { to { transform: scaleX(1) } }

        .sp-stump { top: 140px; width: 12px; height: 106px; border-radius: 6px; background: linear-gradient(90deg, #8C95C4, #F4F6FF 45%, #6B74A6); transform-origin: 50% 100%; transform: scaleY(0); }
        .sp-s1 { left: 128px } .sp-s3 { left: 180px }
        .sp-pivot { left: 154px; top: 140px; width: 12px; height: 106px; transform-origin: 50% 100%; }
        .sp-s2 { left: 0; top: 0; }
        .play .sp-s1 { animation: rise 620ms cubic-bezier(.2,.9,.3,1.25) .3s forwards, wobble 500ms ease-out 2.18s; }
        .play .sp-s2 { animation: rise 620ms cubic-bezier(.2,.9,.3,1.25) .45s forwards; }
        .play .sp-s3 { animation: rise 620ms cubic-bezier(.2,.9,.3,1.25) .6s forwards, wobble 500ms ease-out 2.18s; }
        .play .sp-pivot { animation: knock 900ms cubic-bezier(.25,1.5,.45,1) 2.15s forwards; }
        @keyframes rise { to { transform: scaleY(1) } }
        @keyframes wobble { 0%,100% { transform: scaleY(1) rotate(0) } 30% { transform: scaleY(1) rotate(-3deg) } 60% { transform: scaleY(1) rotate(2deg) } }
        @keyframes knock { to { transform: rotate(24deg) } }

        .sp-bail { top: 132px; width: 40px; height: 7px; border-radius: 4px; background: #FFDB85; opacity: 0; }
        .sp-bail-l { left: 126px } .sp-bail-r { left: 154px }
        .play .sp-bail-l { animation: bail-in 360ms ease-out 1s forwards, fly-l 1500ms cubic-bezier(.25,.6,.4,1) 2.15s forwards; }
        .play .sp-bail-r { animation: bail-in 360ms ease-out 1.1s forwards, fly-r 1600ms cubic-bezier(.25,.6,.4,1) 2.15s forwards; }
        @keyframes bail-in { from { opacity: 0; transform: translateY(-14px) } to { opacity: 1; transform: none } }
        @keyframes fly-l { 0% { opacity: 1; transform: translate(0,0) rotate(0) } 40% { opacity: 1; transform: translate(-46px,-130px) rotate(-260deg) } 100% { opacity: 0; transform: translate(-96px,40px) rotate(-620deg) } }
        @keyframes fly-r { 0% { opacity: 1; transform: translate(0,0) rotate(0) } 40% { opacity: 1; transform: translate(54px,-118px) rotate(300deg) } 100% { opacity: 0; transform: translate(110px,50px) rotate(700deg) } }

        /* ball: the path element is moved, the ball inside spins */
        .sp-ball-path { left: 0; top: 0; width: 0; height: 0; opacity: 0; transform: translate(-40px,300px); }
        .play .sp-ball-path { animation: ball-fly 850ms cubic-bezier(.35,0,.75,.6) 1.3s forwards, ball-bounce 700ms ease-out 2.15s forwards; }
        @keyframes ball-fly { 0% { opacity: 1; transform: translate(-40px,300px) rotate(-38deg) scale(.8) } 30% { opacity: 1; transform: translate(30px,252px) rotate(-32deg) scale(.9) } 65% { opacity: 1; transform: translate(105px,214px) rotate(-22deg) scale(1) } 100% { opacity: 1; transform: translate(160px,196px) rotate(-14deg) scale(1.08) } }
        @keyframes ball-bounce { 0% { opacity: 1; transform: translate(160px,196px) rotate(-14deg) scale(1.08) } 45% { opacity: 1; transform: translate(132px,232px) rotate(-14deg) scale(1) } 100% { opacity: 0; transform: translate(96px,236px) rotate(-14deg) scale(.9) } }
        .sp-ball { left: -15px; top: -15px; width: 30px; height: 30px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #FF8A9B 0%, #C81E3A 45%, #5E0A1A 100%); }
        .sp-ball svg { display: block; }
        .play .sp-ball { animation: spin 425ms linear 1.3s 2; }
        @keyframes spin { to { transform: rotate(-360deg) } }
        .sp-trail { left: -96px; top: -5px; width: 90px; height: 10px; border-radius: 5px; background: linear-gradient(90deg, rgba(226,54,79,0), rgba(255,179,190,.9)); opacity: 0; }
        .play .sp-trail { animation: trail 1100ms ease-out 1.35s forwards; }
        @keyframes trail { 0% { opacity: 0 } 25%, 70% { opacity: .95 } 100% { opacity: 0 } }

        /* impact */
        .sp-burst { left: 140px; top: 176px; width: 40px; height: 40px; border-radius: 50%; border: 3px solid #FFDB85; opacity: 0; }
        .sp-burst-2 { border-width: 2px; border-color: #FF7AC6; }
        .play .sp-burst { animation: burst 900ms ease-out 2.15s forwards; }
        .play .sp-burst-2 { animation-delay: 2.3s; }
        @keyframes burst { 0% { opacity: 1; transform: scale(.4) } 100% { opacity: 0; transform: scale(5) } }
        .sp-glow { left: 110px; top: 146px; width: 100px; height: 100px; border-radius: 50%; background: radial-gradient(closest-side, rgba(255,231,163,.95), rgba(255,231,163,.35) 55%, rgba(255,231,163,0)); opacity: 0; }
        .play .sp-glow { animation: glow 700ms ease-out 2.15s forwards; }
        @keyframes glow { 0% { opacity: 0; transform: scale(.3) } 25% { opacity: .9; transform: scale(1.2) } 100% { opacity: 0; transform: scale(2) } }
        .sp-chip { left: 157px; top: 192px; border-radius: 1px; opacity: 0; }
        .play .sp-chip { animation: chip 1100ms cubic-bezier(.2,.7,.4,1) 2.17s forwards; }
        @keyframes chip { 0% { opacity: 1; transform: translate(0,0) rotate(0) } 100% { opacity: 0; transform: translate(var(--dx),var(--dy)) rotate(var(--r)) } }
        .sp-dust { top: 237px; width: 18px; height: 18px; border-radius: 50%; background: radial-gradient(closest-side, rgba(194,200,234,.8), rgba(194,200,234,0)); opacity: 0; }
        .play .sp-dust { animation: dust 1200ms ease-out 2.2s forwards; }
        @keyframes dust { 0% { opacity: .7; transform: translate(0,0) scale(.4) } 100% { opacity: 0; transform: translate(var(--dx),-18px) scale(2.4) } }

        .splash-brand { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; }
        .splash-logo { border-radius: 22px; opacity: 0; transform: scale(.6); box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 20px 50px -10px rgba(226,54,79,.55); }
        .play .splash-logo { animation: logo-in 760ms cubic-bezier(.2,1.4,.4,1) 3.5s forwards; }
        @keyframes logo-in { to { opacity: 1; transform: scale(1) } }
        .splash-word { font-size: 44px; font-weight: 800; color: #eef1ff; opacity: 0; transform: translateY(12px); }
        .splash-tag { font-size: 13px; color: #8c95c4; opacity: 0; transform: translateY(12px); }
        .splash-owner { position: absolute; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom, 0px) + 28px); text-align: center; font-size: 12px; letter-spacing: .04em; color: rgba(255,255,255,.6); opacity: 0; }
        .play .splash-word { animation: word-in 560ms ease-out 3.85s forwards; }
        .play .splash-tag, .play .splash-owner { animation: word-in 560ms ease-out 4.1s forwards; }
        @keyframes word-in { to { opacity: 1; transform: translateY(0) } }

        @media (prefers-reduced-motion: reduce) {
          .sp-stage, .sf { display: none; }
          .play .splash-logo, .play .splash-word, .play .splash-tag, .play .splash-owner { animation: word-in 200ms ease-out forwards; transform: none; }
        }
      `}</style>
    </div>
  );
}
