"use client";

import { useEffect, useState } from "react";
import { Radio, Video } from "lucide-react";

type Platform = "youtube" | "facebook" | "custom";
const SERVERS: Record<Exclude<Platform, "custom">, string> = {
  youtube: "rtmp://a.rtmp.youtube.com/live2",
  facebook: "rtmps://live-api-s.facebook.com:443/rtmp",
};
type Cap = { isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, { start: (o: object) => Promise<unknown> }> };

/**
 * Stream from this phone's camera with the scoreboard on the video (Android app only).
 * The stream key stays on this phone only; it is never sent to Innings.
 */
export default function GoLivePhone({ overlayUrl }: { overlayUrl: string }) {
  const [ok, setOk] = useState(false);
  const [platform, setPlatform] = useState<Platform>("youtube");
  const [server, setServer] = useState("");
  const [key, setKey] = useState("");
  const [quality, setQuality] = useState("720");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: Cap }).Capacitor;
    setOk(!!cap?.isPluginAvailable?.("InningsLive"));
    try {
      const s = JSON.parse(localStorage.getItem("innings:golive") ?? "{}");
      if (s.platform) setPlatform(s.platform);
      if (s.server) setServer(s.server);
      if (s.key) setKey(s.key);
      if (s.quality) setQuality(s.quality);
    } catch {}
  }, []);

  if (!ok) {
    return <p className="rounded-xl bg-canvas px-3 py-2.5 text-[12px] text-steel-500">Update the Innings app to go live straight from this phone's camera.</p>;
  }

  const base = platform === "custom" ? server.trim() : SERVERS[platform];
  async function record() {
    setErr(null);
    const cap = (window as unknown as { Capacitor?: Cap }).Capacitor;
    try {
      await cap?.Plugins?.InningsLive?.start({ recordOnly: true, overlayUrl, quality });
    } catch (e) {
      setErr((e as Error)?.message ?? "Couldn't open the camera.");
    }
  }
  async function go() {
    setErr(null);
    const k = key.trim();
    if (!base || !/^rtmps?:\/\//.test(base)) return setErr("Add the stream URL (starts with rtmp://).");
    if (!k) return setErr("Paste your stream key.");
    try {
      localStorage.setItem("innings:golive", JSON.stringify({ platform, server, key: k, quality }));
    } catch {}
    const cap = (window as unknown as { Capacitor?: Cap }).Capacitor;
    try {
      await cap?.Plugins?.InningsLive?.start({ rtmpUrl: `${base.replace(/\/$/, "")}/${k}`, overlayUrl, quality });
    } catch (e) {
      setErr((e as Error)?.message ?? "Couldn't open the camera.");
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border-2 border-leather/40 bg-leather/5 p-3">
      <p className="flex items-center gap-2 text-[15px] font-bold text-ink">
        <Video size={18} className="text-leather" /> Go live from this phone
      </p>
      <div className="grid grid-cols-3 gap-2">
        {(["youtube", "facebook", "custom"] as Platform[]).map((p) => (
          <button key={p} type="button" onClick={() => setPlatform(p)} className={`rounded-xl border py-2 text-[13px] font-semibold ${platform === p ? "border-navy bg-navy text-white" : "border-black/10 bg-white text-ink"}`}>
            {p === "youtube" ? "YouTube" : p === "facebook" ? "Facebook" : "Other"}
          </button>
        ))}
      </div>
      {platform === "custom" && <input className="field !py-2.5" value={server} onChange={(e) => setServer(e.target.value)} placeholder="Stream URL, e.g. rtmp://…" autoCapitalize="none" />}
      <input className="field !py-2.5 font-mono" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Stream key" autoCapitalize="none" autoComplete="off" />
      <div className="flex gap-2">
        {[
          ["480", "480p (weak net)"],
          ["720", "720p"],
          ["1080", "1080p"],
        ].map(([v, l]) => (
          <button key={v} type="button" onClick={() => setQuality(v)} className={`flex-1 rounded-xl border py-2 text-[12px] font-semibold ${quality === v ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
            {l}
          </button>
        ))}
      </div>
      {err && <p className="text-[13px] font-semibold text-leather">{err}</p>}
      <button type="button" onClick={go} className="flex w-full items-center justify-center gap-2 rounded-xl bg-leather py-3 text-[15px] font-bold text-white active:scale-[.98]">
        <Radio size={18} /> Open camera
      </button>
      <button type="button" onClick={record} className="btn-ghost w-full !py-2.5 text-[14px]">
        <Video size={17} /> Record only (no live)
      </button>
      <p className="text-[11px] text-steel-500">The key is saved only on this phone. Hold the phone sideways; the scoreboard is added to the video. Tap REC to save the video to your Gallery (Movies › Innings).</p>
    </div>
  );
}
