"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Scissors, Share2 } from "lucide-react";
import { drawPoster, type Design, type Pic, type PosterData, type PosterSize } from "@/lib/poster-draw";
import { cutout } from "@/lib/cutout";
import { uploadPoster } from "@/app/poster-actions";

export interface PosterInput {
  team: string;
  short: string;
  color: string;
  event: string | null;
  city: string | null;
  logo: string | null;
  players: { name: string; tag: string | null; captain: boolean; photo: string | null }[];
}

/** Photos from storage go through our own server so the canvas can be exported. */
function proxied(u: string) {
  return /^https?:\/\//.test(u) ? `/api/img?u=${encodeURIComponent(u)}` : u;
}
function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = proxied(src);
  });
}

const DESIGNS: { id: Design; label: string }[] = [
  { id: "board", label: "Team sheet" },
  { id: "spotlight", label: "Captain spotlight" },
];
const SIZES: { id: PosterSize; label: string }[] = [
  { id: "post", label: "Post 4:5" },
  { id: "story", label: "Status 9:16" },
];

export default function SquadPoster({ input, fileName }: { input: PosterInput; fileName: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [design, setDesign] = useState<Design>("board");
  const [size, setSize] = useState<PosterSize>("post");
  const [cut, setCut] = useState(false);
  const [pics, setPics] = useState<{ photos: (Pic | null)[]; logo: Pic | null; glyph: Pic | null } | null>(null);
  const [cutPics, setCutPics] = useState<(Pic | null)[] | null>(null);
  const [cutting, setCutting] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Load fonts + pictures once
  useEffect(() => {
    let live = true;
    (async () => {
      await Promise.all([document.fonts.load('800 40px "Barlow Condensed"'), document.fonts.load('800 20px "Manrope Variable"')]).catch(() => undefined);
      const [photos, logo, glyph] = await Promise.all([Promise.all(input.players.map((p) => (p.photo ? loadImg(p.photo) : Promise.resolve(null)))), input.logo ? loadImg(input.logo) : Promise.resolve(null), loadImg("/brand/glyph-gold.png")]);
      if (live) setPics({ photos, logo, glyph });
    })();
    return () => {
      live = false;
    };
  }, [input]);

  // Cut out backgrounds the first time it's switched on
  useEffect(() => {
    if (!cut || cutPics || !pics) return;
    let live = true;
    (async () => {
      const out: (Pic | null)[] = [];
      const total = pics.photos.filter(Boolean).length;
      let n = 0;
      try {
        for (const p of pics.photos) {
          if (!p) {
            out.push(null);
            continue;
          }
          setCutting(`Removing backgrounds… ${++n}/${total}`);
          out.push(await cutout(p as HTMLImageElement));
        }
        if (live) setCutPics(out);
      } catch {
        if (live) {
          setMsg("Couldn't remove backgrounds on this phone. Showing the normal photos.");
          setCut(false);
        }
      } finally {
        if (live) setCutting(null);
      }
    })();
    return () => {
      live = false;
    };
  }, [cut, cutPics, pics]);

  // Draw
  useEffect(() => {
    if (!pics || !canvas.current) return;
    const useCut = cut && !!cutPics;
    const data: PosterData = {
      team: input.team,
      short: input.short,
      color: input.color,
      event: input.event,
      city: input.city,
      logo: pics.logo,
      glyph: pics.glyph,
      cut: useCut,
      players: input.players.map((p, i) => ({ name: p.name, tag: p.tag, captain: p.captain, photo: (useCut ? cutPics![i] : pics.photos[i]) ?? null })),
    };
    drawPoster(canvas.current, data, design, size);
  }, [pics, cutPics, cut, design, size, input]);

  const exportJpeg = () => canvas.current!.toDataURL("image/jpeg", 0.92);

  async function share() {
    setMsg(null);
    setBusy("share");
    try {
      const dataUrl = exportJpeg();
      const name = `${fileName}-${design}-${size}.jpg`;
      const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean } }).Capacitor;
      // 1. App with the share plugin: save to cache and open the share sheet (WhatsApp, Gallery…)
      if (cap?.isNativePlatform?.() && cap.isPluginAvailable?.("Share") && cap.isPluginAvailable?.("Filesystem")) {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const f = await Filesystem.writeFile({ path: name, data: dataUrl.split(",")[1], directory: Directory.Cache });
        await Share.share({ title: `${input.team} squad`, files: [f.uri] });
        return;
      }
      // 2. Browser that can share files
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], name, { type: "image/jpeg" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${input.team} squad` });
        return;
      }
      // 3. Older app version: open the poster where it can be saved / shared
      if (cap?.isNativePlatform?.()) {
        const r = await uploadPoster(dataUrl);
        if (!r.url) throw new Error(r.error);
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url: r.url, toolbarColor: "#006A4E" });
        setMsg("Long-press the poster to save or share it.");
        return;
      }
      download(dataUrl, name);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError" && !/cancel/i.test(String((e as Error)?.message))) setMsg((e as Error)?.message || "Couldn't share. Try Save.");
    } finally {
      setBusy(null);
    }
  }

  function download(dataUrl: string, name: string) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <div className="px-4 pb-10 pt-4">
      <div className="flex gap-2">
        {DESIGNS.map((x) => (
          <button key={x.id} type="button" onClick={() => setDesign(x.id)} className={`flex-1 rounded-xl border py-2.5 text-[14px] font-semibold ${design === x.id ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {SIZES.map((x) => (
          <button key={x.id} type="button" onClick={() => setSize(x.id)} className={`flex-1 rounded-xl border py-2 text-[13px] font-semibold ${size === x.id ? "border-navy bg-navy text-white" : "border-black/10 bg-white text-ink"}`}>
            {x.label}
          </button>
        ))}
      </div>
      <label className="metal-card mt-3 flex items-center gap-3 px-4 py-3">
        <Scissors size={18} className="text-pitch-deep" />
        <span className="flex-1">
          <span className="block text-[15px] font-semibold text-ink">Remove photo backgrounds</span>
          <span className="block text-[12px] text-steel-500">{cutting ?? "Works on the phone. First time takes a few seconds."}</span>
        </span>
        <input type="checkbox" className="h-5 w-5 accent-[#16A34A]" checked={cut} disabled={!!cutting} onChange={(e) => setCut(e.target.checked)} />
      </label>

      <div className="relative mt-4 overflow-hidden rounded-2xl bg-black/5 shadow-metal">
        <canvas ref={canvas} className="block h-auto w-full" />
        {(!pics || cutting) && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60">
            <Loader2 className="animate-spin text-pitch-deep" size={28} />
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <button type="button" disabled={!pics || !!busy} onClick={share} className="btn-primary flex-1">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />} Share
        </button>
        <button type="button" disabled={!pics} onClick={() => download(exportJpeg(), `${fileName}-${design}-${size}.jpg`)} className="btn-ghost flex-1">
          <Download size={18} /> Save
        </button>
      </div>
      {msg && <p className="mt-3 text-center text-[13px] font-semibold text-steel-500">{msg}</p>}
      <p className="mt-3 text-center text-[12px] text-steel-500">Players without a photo show a placeholder. Add photos and the poster updates.</p>
    </div>
  );
}
