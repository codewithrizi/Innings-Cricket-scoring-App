"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const KEY = "innings:tour";
const SLIDES = [
  {
    icon: "🏏",
    title: "Score every ball in one tap",
    text: "Pick the ball, add two teams and tap the runs. It keeps working without internet, and everyone can follow your match live.",
    tip: "Score → choose ball → start",
  },
  {
    icon: "🏆",
    title: "Run a tournament in 2 minutes",
    text: "Choose a ready format and paste your team names. Fixtures, points table, posters and certificates are made for you.",
    tip: "Leagues → Create a tournament",
  },
  {
    icon: "🎥",
    title: "Go live from your phone",
    text: "Open a match and tap Go Live. Stream to YouTube or Facebook with the scoreboard on your video, or record it to your gallery.",
    tip: "Match → ▶ Go Live",
  },
];

/** First-time tour (once per phone). Settings can show it again. */
export default function WelcomeTour() {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const touch = useRef<number | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) !== "done") setOpen(true);
    } catch {
      /* storage blocked: skip the tour */
    }
  }, []);

  const close = () => {
    try {
      localStorage.setItem(KEY, "done");
    } catch {}
    setOpen(false);
  };
  if (!open) return null;
  const s = SLIDES[i];
  const last = i === SLIDES.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Innings"
      className="fixed inset-0 z-[80] flex flex-col bg-[radial-gradient(120%_80%_at_50%_0%,#11946a,#006A4E_45%,#012a1f)] px-6 text-white"
      style={{ paddingTop: "max(20px, env(safe-area-inset-top))", paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (dx < -50 && !last) setI(i + 1);
        if (dx > 50 && i > 0) setI(i - 1);
      }}
    >
      <div className="flex justify-end">
        <button type="button" onClick={close} className="rounded-full px-3 py-1.5 text-[14px] font-semibold text-white/80 active:bg-white/10">
          Skip
        </button>
      </div>
      <div key={i} className="flex flex-1 animate-[fadeUp_.35s_ease] flex-col items-center justify-center text-center">
        <span className="flex h-36 w-36 items-center justify-center rounded-full bg-white/10 text-[78px] shadow-[0_0_80px_rgba(242,201,76,.35)] ring-1 ring-white/20">{s.icon}</span>
        <h2 className="mt-8 text-[28px] font-extrabold leading-tight">{s.title}</h2>
        <p className="mt-3 max-w-[330px] text-[16px] leading-relaxed text-white/80">{s.text}</p>
        <span className="mt-5 rounded-full bg-[#F2C94C] px-4 py-1.5 text-[13px] font-bold text-[#1a1405]">{s.tip}</span>
      </div>
      <div className="flex justify-center gap-2 pb-5">
        {SLIDES.map((_, k) => (
          <button key={k} type="button" aria-label={`Slide ${k + 1}`} onClick={() => setI(k)} className={`h-2 rounded-full transition-all ${k === i ? "w-7 bg-[#F2C94C]" : "w-2 bg-white/35"}`} />
        ))}
      </div>
      {last ? (
        <div className="space-y-2">
          <Link href="/score" onClick={close} className="flex h-14 w-full items-center justify-center rounded-2xl bg-[#F2C94C] text-[17px] font-extrabold text-[#1a1405]">
            Start scoring
          </Link>
          <button type="button" onClick={close} className="h-12 w-full rounded-2xl bg-white/12 text-[15px] font-semibold">
            Explore the app
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setI(i + 1)} className="h-14 w-full rounded-2xl bg-white text-[17px] font-extrabold text-[#006A4E]">
          Next
        </button>
      )}
    </div>
  );
}

/** Settings: show the tour again. */
export function ShowTourAgain() {
  return (
    <button
      type="button"
      onClick={() => {
        try {
          localStorage.removeItem(KEY);
        } catch {}
        location.href = "/";
      }}
      className="btn-ghost w-full"
    >
      Show the welcome tour again
    </button>
  );
}
