"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Copy, KeyRound, Lock, MonitorPlay } from "lucide-react";
import { getOverlayInfo, redeemStreamToken, type OverlayInfo } from "@/app/stream-actions";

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
          <p className="max-w-[280px] text-[13px] text-steel-500">Enter your access code to turn on the scoreboard for this match.</p>
        </div>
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

  const url = typeof window !== "undefined" ? `${window.location.origin}${data.path}` : data.path ?? "";
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl bg-pitch/10 p-3">
        <MonitorPlay className="shrink-0 text-pitch-deep" />
        <p className="text-[13px] font-semibold text-ink">{data.scope === "EVENT" ? "Unlocked for every match of this tournament." : "Unlocked for this match."}</p>
      </div>
      <div className="rounded-2xl border border-black/[0.08] bg-canvas p-3">
        <p className="text-[12px] font-semibold text-steel-500">Overlay link</p>
        <p className="mt-1 break-all font-mono text-[12px] text-ink">{url}</p>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {}
          }}
          className="btn-primary mt-3 w-full"
        >
          {copied ? <Check size={17} /> : <Copy size={17} />} {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <ol className="list-decimal space-y-1.5 pl-5 text-[13px] text-steel-700">
        <li>Send this link to the phone that will stream (the camera phone).</li>
        <li>In your streaming app (Larix Broadcaster, PRISM or OBS), add it as a web / browser overlay.</li>
        <li>Go live. The scoreboard updates by itself after every ball.</li>
      </ol>
      <p className="text-[11px] text-steel-500">Keep the link private: anyone with it can show this scoreboard.</p>
    </div>
  );
}
