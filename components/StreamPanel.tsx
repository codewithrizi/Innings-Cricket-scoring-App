"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Copy, KeyRound, Lock, MonitorPlay } from "lucide-react";
import { getOverlayInfo, redeemStreamToken, unlockWithAd, type OverlayInfo } from "@/app/stream-actions";
import UnlockVideo from "@/components/UnlockVideo";
import { adsActive, showRewarded } from "@/lib/ads";
import GoLivePhone from "@/components/GoLivePhone";

/**
 * Live-stream overlay for this match.
 * Locked: only an access-code box (Google Play payments policy: no prices,
 * links or contact buttons for buying it inside the app).
 * Unlocked: the overlay link to paste into the streaming app.
 */
export default function StreamPanel({ matchId }: { matchId: string }) {
  const [data, setData] = useState<OverlayInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const [adsOn, setAdsOn] = useState(false);
  const [watching, setWatching] = useState(false);

  useEffect(() => {
    void adsActive().then(setAdsOn);
  }, []);

  async function watchToUnlock() {
    setError(null);
    setWatching(true);
    const ok = await showRewarded();
    setWatching(false);
    if (!ok) return setError("The video didn't finish. Try again.");
    const r = await unlockWithAd(matchId);
    if ("error" in r) setError(r.error);
    else setData(r);
  }

  useEffect(() => {
    let alive = true;
    void getOverlayInfo(matchId).then((r) => {
      if (!alive) return;
      if ("error" in r) setError(r.error);
      else setData(r);
    });
    return () => {
      alive = false;
    };
  }, [matchId]);

  const redeem = () =>
    start(async () => {
      setError(null);
      const r = await redeemStreamToken(matchId, code);
      if ("error" in r) setError(r.error);
      else setData(r);
    });

  if (!data) {
    return <p className="py-4 text-center text-[14px] text-steel-500">{error ?? "Loading…"}</p>;
  }

  if (!data.unlocked) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-2 pt-2 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-navy text-amberx">
            <Lock size={24} />
          </span>
          <p className="text-[16px] font-bold text-ink">Live stream scoreboard</p>
          <p className="max-w-[280px] text-[13px] text-steel-500">{adsOn ? "Watch a short video, or enter an access code, to turn on Go Live and the scoreboard for this match." : "Enter your access code to turn on the scoreboard for this match."}</p>
        </div>
        {adsOn && (
          <>
            <UnlockVideo watching={watching} onUnlock={() => void watchToUnlock()} label="Watch a video to unlock this match" />
            <p className="text-center text-[12px] font-semibold text-steel-500">or use an access code</p>
          </>
        )}
        <label className="block">
          <span className="sr-only">Access code</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="INN-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={16}
            className="field text-center font-mono text-[18px] tracking-[3px]"
          />
        </label>
        {error && <p className="rounded-xl bg-leather/10 px-3 py-2 text-[13px] font-semibold text-leather">{error}</p>}
        <button type="button" disabled={pending || code.replace(/[^0-9A-Z]/gi, "").length < 8} onClick={redeem} className="btn-primary w-full">
          <KeyRound size={17} /> {pending ? "Checking…" : "Unlock"}
        </button>
      </div>
    );
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const fixed = data.personalPath ? `${origin}${data.personalPath}` : null;
  const url = `${origin}${data.path ?? ""}`;
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl bg-pitch/10 p-3">
        <MonitorPlay className="shrink-0 text-pitch-deep" />
        <p className="text-[13px] font-semibold text-ink">{data.scope === "EVENT" ? "Unlocked for every match of this tournament." : "Unlocked for this match."}</p>
      </div>
      <GoLivePhone overlayUrl={url} />
      <p className="text-center text-[12px] font-semibold text-steel-500">or use another streaming app</p>
      {fixed && (
        <div className="rounded-2xl border-2 border-amberx bg-amberx/10 p-3">
          <p className="text-[14px] font-bold text-ink">Your scoreboard link</p>
          <p className="mt-0.5 text-[12px] text-steel-700">Same link for every match. Add it to your streaming app once; it switches to your new match by itself.</p>
          <p className="mt-2 break-all font-mono text-[12px] text-ink">{fixed}</p>
          <button type="button" onClick={() => copy(fixed)} className="btn-primary mt-3 w-full">
            {copied ? <Check size={17} /> : <Copy size={17} />} {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      )}
      <ol className="list-decimal space-y-1.5 pl-5 text-[13px] text-steel-700">
        <li>First time only: in Larix (or OBS / PRISM) add this link as a web overlay.</li>
        <li>Every match: unlock here, then press Start in your streaming app.</li>
      </ol>
      <details className="text-[12px] text-steel-500">
        <summary className="cursor-pointer font-semibold">Link for this match only</summary>
        <p className="mt-1 break-all font-mono">{url}</p>
        <button type="button" onClick={() => copy(url)} className="mt-1 font-semibold text-link">
          Copy
        </button>
      </details>
    </div>
  );
}
