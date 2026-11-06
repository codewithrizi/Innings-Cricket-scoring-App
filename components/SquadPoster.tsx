"use client";

import { useEffect, useRef, useState } from "react";
import { usePremium } from "@/lib/premium";
import UnlockVideo from "@/components/UnlockVideo";
import { Download, Loader2, Scissors, Share2 } from "lucide-react";
import { drawPoster, POSTER_DESIGNS, type Design, type Pic, type PosterData, type PosterSize } from "@/lib/poster-draw";
import { cutoutDataUrl } from "@/lib/cutout";
import { saveRowCutouts } from "@/app/player-actions";
import { downloadPoster as download, isCancel, loadImg, posterFonts, sharePoster } from "@/lib/poster-share";

export interface PosterInput {
  team: string;
  short: string;
  color: string;
  event: string | null;
  city: string | null;
  logo: string | null;
  players: { name: string; tag: string | null; captain: boolean; role?: string | null; photo: string | null; cut?: string | null; rowId?: string; saveable?: boolean }[];
}

const DESIGNS: { id: Design; label: string }[] = POSTER_DESIGNS;
const SIZES: { id: PosterSize; label: string }[] = [
  { id: "post", label: "Post 4:5" },
  { id: "story", label: "Status 9:16" },
];

export default function SquadPoster({ input, fileName, saveTo }: { input: PosterInput; fileName: string; saveTo?: { kind: "club" | "event"; id: string } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [design, setDesign] = useState<Design>("board");
  const [size, setSize] = useState<PosterSize>("post");
  const [cut, setCut] = useState(false);
  const [pics, setPics] = useState<{ photos: (Pic | null)[]; cuts: (Pic | null)[]; logo: Pic | null; glyph: Pic | null } | null>(null);
  const [cutPics, setCutPics] = useState<(Pic | null)[] | null>(null);
  const [cutting, setCutting] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const cutDone = useRef<Promise<void> | null>(null);
  const prem = usePremium("squad", design);

  // Load fonts, photos and the saved no-background copies
  useEffect(() => {
    let live = true;
    (async () => {
      await posterFonts();
      const [photos, cuts, logo, glyph] = await Promise.all([
        Promise.all(input.players.map((p) => (p.photo ? loadImg(p.photo) : null))),
        Promise.all(input.players.map((p) => (p.cut ? loadImg(p.cut) : null))),
        input.logo ? loadImg(input.logo) : null,
        loadImg("/brand/glyph-gold.png"),
      ]);
      if (!live) return;
      setPics({ photos, cuts, logo, glyph });
      if (photos.every((ph, i) => !ph || cuts[i])) setCutPics(cuts);
    })();
    return () => {
      live = false;
    };
  }, [input]);

  // Photos without a saved cut-out: make them now (and save them for next time when allowed)
  useEffect(() => {
    if (!cut || cutPics || !pics) return;
    let live = true;
    cutDone.current = (async () => {
      const out = [...pics.cuts];
      const todo = pics.photos.map((ph, i) => (ph && !out[i] ? i : -1)).filter((i) => i >= 0);
      const toSave: { rowId: string; src: string; dataUrl: string }[] = [];
      try {
        for (let k = 0; k < todo.length; k++) {
          const i = todo[k];
          if (live) setCutting(`Preparing photos… ${k + 1}/${todo.length}`);
          const dataUrl = await cutoutDataUrl(pics.photos[i] as HTMLImageElement);
          if (!dataUrl) continue;
          out[i] = await loadImg(dataUrl);
          const pl = input.players[i];
          if (saveTo && pl.saveable && pl.rowId && pl.photo) toSave.push({ rowId: pl.rowId, src: pl.photo, dataUrl });
        }
        if (live) setCutPics(out);
        if (saveTo && toSave.length) void saveRowCutouts(saveTo.kind, saveTo.id, toSave).catch(() => undefined);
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
  }, [cut, cutPics, pics, input, saveTo]);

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
      players: input.players.map((p, i) => ({ name: p.name, tag: p.tag, captain: p.captain, role: p.role ?? null, photo: (useCut ? cutPics![i] ?? pics.photos[i] : pics.photos[i]) ?? null })),
    };
    drawPoster(canvas.current, data, design, size);
  }, [pics, cutPics, cut, design, size, input]);

  const exportJpeg = () => canvas.current!.toDataURL("image/jpeg", 0.92);

  async function share() {
    setMsg(null);
    setBusy("share");
    try {
      setMsg(await sharePoster(exportJpeg(), `${fileName}-${design}-${size}.jpg`, `${input.team} squad`));
      prem.used();
    } catch (e) {
      if (!isCancel(e)) setMsg((e as Error)?.message || "Couldn't share. Try Save.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="px-4 pb-10 pt-4">
      <div className="-mx-4 grid auto-cols-max grid-flow-col grid-rows-2 gap-2 overflow-x-auto px-4 pb-1">
        {DESIGNS.map((x) => (
          <button key={x.id} type="button" onClick={() => setDesign(x.id)} className={`shrink-0 rounded-xl border px-4 py-2.5 text-[14px] font-semibold ${design === x.id ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
            {prem.isPremium(x.id) ? "🔒 " : ""}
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
          <span className="block text-[15px] font-semibold text-ink">Cut-out style (remove backgrounds)</span>
          <span className="block text-[12px] text-steel-500">{cutting ?? (cut ? "Players stand on the poster without their photo background." : "Off: each player's profile picture is shown exactly as it is.")}</span>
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

      {prem.locked ? (
        <div className="mt-4">
          <UnlockVideo watching={prem.watching} onUnlock={() => void prem.unlock()} note="Premium template: one short video unlocks it for one poster." />
        </div>
      ) : (
      <div className="mt-4 flex gap-2">
        <button type="button" disabled={!pics || !!busy || !!cutting} onClick={share} className="btn-primary flex-1">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />} Share
        </button>
        <button type="button" disabled={!pics || !!cutting} onClick={() => (download(exportJpeg(), `${fileName}-${design}-${size}.jpg`), prem.used())} className="btn-ghost flex-1">
          <Download size={18} /> Save
        </button>
      </div>
      )}
      {msg && <p className="mt-3 text-center text-[13px] font-semibold text-steel-500">{msg}</p>}
      <p className="mt-3 text-center text-[12px] text-steel-500">Players without a photo show a placeholder. Add photos and the poster updates.</p>
    </div>
  );
}
