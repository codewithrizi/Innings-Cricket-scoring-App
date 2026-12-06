"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, ImagePlus, Loader2, Share2 } from "lucide-react";
import { AWARD_SIZES, AWARD_TEMPLATES, drawAward, type AwardPoster as AwardData, type AwardSize, type AwardTpl } from "@/lib/poster-awards";
import type { Pic } from "@/lib/poster-bg";
import { cutout } from "@/lib/cutout";
import { usePremium } from "@/lib/premium";
import UnlockVideo from "@/components/UnlockVideo";
import { downloadPoster, isCancel, loadImg, posterFonts, sharePoster } from "@/lib/poster-share";

export interface AwardInput {
  kicker: string;
  headline: string;
  name: string;
  team: string;
  teamShort: string;
  color: string;
  teamLogo: string | null;
  photo: string | null;
  cut: string | null;
  stats: [string, string][];
  event: string;
  note: string;
  fileName: string;
}

const SIZE_LABEL: Record<AwardSize, string> = { post: "Post 4:5", square: "Square", story: "Status 9:16" };

export default function AwardPoster({ input }: { input: AwardInput }) {
  const [tpl, setTpl] = useState<AwardTpl>("a-gold");
  const [size, setSize] = useState<AwardSize>("post");
  const [pics, setPics] = useState<{ logo: Pic | null; glyph: Pic | null; photo: Pic | null; isCut: boolean } | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const prem = usePremium("award", tpl);

  useEffect(() => {
    let live = true;
    setPics(null);
    (async () => {
      await posterFonts();
      const [logo, glyph, cut, raw] = await Promise.all([
        input.teamLogo ? loadImg(input.teamLogo) : null,
        loadImg("/brand/glyph-gold.png"),
        input.cut ? loadImg(input.cut) : null,
        !input.cut && input.photo ? loadImg(input.photo) : null,
      ]);
      if (!live) return;
      setPics({ logo, glyph, photo: cut ?? raw, isCut: !!cut });
      // No saved cut-out yet: try removing the background here
      if (!cut && raw) {
        setWorking("Removing background…");
        cutout(raw)
          .then((c) => live && setPics((p) => (p ? { ...p, photo: c, isCut: true } : p)))
          .catch(() => undefined)
          .finally(() => live && setWorking(null));
      }
    })();
    return () => {
      live = false;
    };
  }, [input]);

  const data: AwardData | null = useMemo(
    () => (pics ? { ...input, teamLogo: pics.logo, photo: pics.photo, isCut: pics.isCut, glyph: pics.glyph } : null),
    [pics, input],
  );

  useEffect(() => {
    const c = canvas.current;
    if (!data || !c) return;
    const [w, h] = AWARD_SIZES[size];
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high"; // the POTM photo is drawn large; the default "low" pixelates it
    drawAward(ctx, data, tpl, size);
  }, [data, tpl, size]);

  async function pickPhoto(f: File) {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
    const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    setPics((p) => (p ? { ...p, photo: c, isCut: false } : p));
    setWorking("Removing background…");
    try {
      const cut = await cutout(c);
      setPics((p) => (p ? { ...p, photo: cut, isCut: true } : p));
    } catch {
      setMsg("Couldn't remove the background on this phone.");
    } finally {
      setWorking(null);
    }
  }

  const exportJpeg = () => canvas.current!.toDataURL("image/jpeg", 0.92);
  const name = `${input.fileName}-${tpl}-${size}.jpg`;

  return (
    <div>
      <p className="mb-2 text-[13px] font-bold text-steel-500">Template</p>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {AWARD_TEMPLATES.map((t) => (
          <button key={t.id} type="button" onClick={() => setTpl(t.id)} className={`shrink-0 rounded-xl border px-4 py-2.5 text-[14px] font-semibold ${tpl === t.id ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
            {prem.isPremium(t.id) ? "🔒 " : ""}
            {t.name}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {(Object.keys(AWARD_SIZES) as AwardSize[]).map((s) => (
          <button key={s} type="button" onClick={() => setSize(s)} className={`flex-1 rounded-xl border py-2 text-[13px] font-semibold ${size === s ? "border-navy bg-navy text-white" : "border-black/10 bg-white text-ink"}`}>
            {SIZE_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="relative mt-4 overflow-hidden rounded-2xl bg-black/5 shadow-metal">
        <canvas ref={canvas} className="block h-auto w-full" />
        {(!pics || working) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/60">
            <Loader2 className="animate-spin text-pitch-deep" size={28} />
            {working && <span className="text-[13px] font-semibold text-ink">{working}</span>}
          </div>
        )}
      </div>
      <button type="button" onClick={() => fileIn.current?.click()} className="btn-ghost mt-3 w-full !py-2.5 text-[14px]">
        <ImagePlus size={17} /> {pics?.photo ? "Use a different photo" : "Add the player's photo"}
      </button>
      <input ref={fileIn} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && void pickPhoto(e.target.files[0])} />
      {prem.locked ? (
        <div className="mt-3">
          <UnlockVideo watching={prem.watching} onUnlock={() => void prem.unlock()} note="Premium template: one short video unlocks it for one poster." />
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={!pics || busy}
            className="btn-primary flex-1"
            onClick={async () => {
              setMsg(null);
              setBusy(true);
              try {
                setMsg(await sharePoster(exportJpeg(), name, `${input.kicker} ${input.headline}`));
                prem.used();
              } catch (e) {
                if (!isCancel(e)) setMsg((e as Error)?.message || "Couldn't share. Try Save.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />} Share
          </button>
          <button type="button" disabled={!pics} onClick={() => (downloadPoster(exportJpeg(), name), prem.used())} className="btn-ghost flex-1">
            <Download size={18} /> Save
          </button>
        </div>
      )}
      {msg && <p className="mt-2 text-center text-[13px] text-steel-700">{msg}</p>}
    </div>
  );
}
