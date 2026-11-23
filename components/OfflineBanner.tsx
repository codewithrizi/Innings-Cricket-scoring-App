"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/** Pages the app keeps a copy of, so they open without internet (the Android app saves every page it loads). */
const KEEP = ["/", "/matches", "/leagues", "/clubs", "/teams", "/score", "/leagues/new", "/clubs/new", "/squads/new", "/search", "/match/offline/score"];
const KEEP_KEY = "innings:kept-at";
const KEEP_EVERY = 12 * 60 * 60 * 1000;
/** App build the saved copies were made for. */
const KEEP_BUILD_KEY = "innings:kept-build";

function inApp(): boolean {
  return /InningsApp/.test(navigator.userAgent);
}

/**
 * The Android app keeps its saved pages per app version and wipes them on every update
 * (OfflineWebViewClient). The timer has to follow that, or an update leaves the phone with
 * no saved pages for up to 12 hours while the timer says "done".
 */
async function appBuild(): Promise<string> {
  try {
    const { App } = await import("@capacitor/app");
    const info = await App.getInfo();
    return info.build || info.version || "";
  } catch {
    return "";
  }
}

/** In the app, quietly refresh the saved copies of the main pages twice a day and after every app update. */
async function keepPages() {
  const build = await appBuild();
  try {
    const last = Number(localStorage.getItem(KEEP_KEY) || 0);
    const keptFor = localStorage.getItem(KEEP_BUILD_KEY) || "";
    if (keptFor === build && Date.now() - last < KEEP_EVERY) return;
    localStorage.setItem(KEEP_KEY, String(Date.now()));
    localStorage.setItem(KEEP_BUILD_KEY, build);
  } catch {
    return;
  }
  void (async () => {
    for (const p of KEEP) {
      if (navigator.onLine === false) return;
      try {
        const r = await fetch(p, { headers: { Accept: "text/html" }, cache: "no-store", credentials: "include" });
        await r.text();
      } catch {
        return;
      }
      await new Promise((ok) => setTimeout(ok, 1500));
    }
  })();
}

/**
 * Without internet the app looks the same: a thin strip says live updates need internet, and
 * anything that has to reach the server (creating a club, team, tournament…) says so instead of failing silently.
 */
export default function OfflineBanner() {
  const [off, setOff] = useState(false);
  const [toast, setToast] = useState(false);

  useEffect(() => {
    const read = () => setOff(navigator.onLine === false);
    read();
    window.addEventListener("online", read);
    window.addEventListener("offline", read);

    // Only speak up for things the person just tapped, not background work
    let touched = 0;
    const mark = (e: Event) => {
      const t = e.target as Element | null;
      // Buttons and forms, not links: opening a page that loads something in the background stays quiet
      if (e.type === "submit" || t?.closest?.("button, input[type=submit], [role=button]")) touched = Date.now();
    };
    document.addEventListener("pointerdown", mark, true);
    document.addEventListener("keydown", mark, true);
    document.addEventListener("submit", mark, true);
    let hide: ReturnType<typeof setTimeout> | undefined;
    const say = () => {
      if (Date.now() - touched > 2500) return;
      setToast(true);
      clearTimeout(hide);
      hide = setTimeout(() => setToast(false), 3500);
    };

    // Saving something (a server action) needs the internet
    const orig = window.fetch;
    const patched: typeof fetch = function (this: unknown, input, init) {
      let action = false;
      try {
        const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        action = h.has("Next-Action");
      } catch {
        /* unusual request */
      }
      if (action && navigator.onLine === false) {
        say();
        return Promise.reject(new TypeError("No internet connection"));
      }
      const p = orig.call(this ?? window, input as RequestInfo, init);
      return action
        ? p.catch((e: unknown) => {
            say();
            throw e;
          })
        : p;
    };
    window.fetch = patched;

    let keep: ReturnType<typeof setTimeout> | undefined;
    if (inApp() && navigator.onLine !== false) keep = setTimeout(() => void keepPages(), 8000);

    return () => {
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
      document.removeEventListener("pointerdown", mark, true);
      document.removeEventListener("keydown", mark, true);
      document.removeEventListener("submit", mark, true);
      if (window.fetch === patched) window.fetch = orig;
      clearTimeout(hide);
      clearTimeout(keep);
    };
  }, []);

  return (
    <>
      {off && (
        <div className="sticky top-0 z-[60] flex items-center justify-center gap-2 bg-[#3b3b3b] px-3 py-1.5 text-[12px] font-semibold text-white" style={{ paddingTop: "max(6px, env(safe-area-inset-top))" }}>
          <WifiOff size={14} /> No internet connection · Connect to see live scores
        </div>
      )}
      {toast && (
        <div role="alert" className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[90] mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-[#2b2b2b] px-4 py-3 text-[13px] text-white shadow-xl">
          <WifiOff size={18} className="shrink-0" />
          <span>
            <b className="block">No internet connection</b>
            Check your connection and try again.
          </span>
        </div>
      )}
    </>
  );
}
