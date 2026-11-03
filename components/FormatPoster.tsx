"use client";

import { useEffect, useRef, useState } from "react";
import { usePremium } from "@/lib/premium";
import UnlockVideo from "@/components/UnlockVideo";
import { Download, Loader2, Share2 } from "lucide-react";
import { drawFormat, FORMAT_SIZES, FORMAT_TEMPLATES, type FormatSize, type FormatTpl } from "@/lib/poster-format";
import type { FormatInput } from "@/lib/format-data";
import type { Pic } from "@/lib/poster-bg";
import { downloadPoster, isCancel, loadImg, posterFonts, sharePoster } from "@/lib/poster-share";
import { freshFormat } from "@/app/poster-actions";

const SIZE_LABEL: Record<FormatSize, string> = { wide: "Wide", post: "Post", square: "Square", story: "Status" };

/** Bracket + groups poster for a tournament's format. */
export default function FormatPoster({ input: first, fileName, tournamentId }: { input: FormatInput; fileName: string; tournamentId?: string }) {
  const [input, setInput] = useState(first);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tpl, setTpl] = useState<FormatTpl>("schedule");
  const [size, setSize] = useState<FormatSize>("wide");
  const [title, setTitle] = useState(input.title);
  const [pics, setPics] = useState<{ logo: Pic | null; glyph: Pic | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const prem = usePremium("format", tpl);

  useEffect(() => {
    let live = true;
    (async () => {
      await posterFonts();
      const [logo, glyph] = await Promise.all([input.logo ? loadImg(input.logo) : null, loadImg("/brand/glyph-gold.png")]);
      if (live) setPics({ logo, glyph });
    })();
    return () => {
      live = false;
    };
  }, [input]);

  useEffect(() => {
    if (pics && canvas.current) drawFormat(canvas.current, { ...input, title, logo: pics.logo, glyph: pics.glyph }, tpl, size);
  }, [pics, input, title, tpl, size]);

  // Pull the latest results while the page is open and right before export
  const refresh = async () => {
    if (!tournamentId) return input;
    const n = await freshFormat(tournamentId).catch(() => null);
    if (n) setInput(n);
    return n ?? input;
  };
  useEffect(() => {
    const iv = setInterval(() => void refresh(), 60000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournamentId]);
  const name = `${fileName}-format-${tpl}.jpg`;
  const jpegFresh = async () => {
    const n = await refresh();
    if (pics && canvas.current) drawFormat(canvas.current, { ...n, title, logo: pics.logo, glyph: pics.glyph }, tpl, size);
    return canvas.current!.toDataURL("image/jpeg", 0.92);
  };
  return (
    <div className="px-4 pb-10 pt-4">
      <div className="-mx-4 grid auto-cols-max grid-flow-col grid-rows-2 gap-2 overflow-x-auto px-4 pb-1">
        {FORMAT_TEMPLATES.map((t) => (
          <button key={t.id} type="button" onClick={() => setTpl(t.id)} className={`shrink-0 rounded-xl border px-4 py-2.5 text-[14px] font-semibold ${tpl === t.id ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
            {prem.isPremium(t.id) ? "🔒 " : ""}
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {(Object.keys(FORMAT_SIZES) as FormatSize[]).map((s) => (
          <button key={s} type="button" onClick={() => setSize(s)} className={`flex-1 rounded-xl border py-2 text-[13px] font-semibold ${size === s ? "border-navy bg-navy text-white" : "border-black/10 bg-white text-ink"}`}>
            {SIZE_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="relative mt-4 overflow-hidden rounded-2xl bg-black/5 shadow-metal">
        <canvas ref={canvas} className="block h-auto w-full" />
        {!pics && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60">
            <Loader2 className="animate-spin text-pitch-deep" size={28} />
          </div>
        )}
      </div>
      {prem.locked ? (
        <div className="mt-4">
          <UnlockVideo watching={prem.watching} onUnlock={() => void prem.unlock()} note="Premium design: one short video unlocks it for one poster." />
        </div>
      ) : (
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          disabled={!pics || busy}
          className="btn-primary flex-1"
          onClick={async () => {
            setMsg(null);
            setBusy(true);
            try {
              setMsg(await sharePoster(await jpegFresh(), name, title));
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
        <button type="button" disabled={!pics || busy} onClick={async () => { setBusy(true); try { downloadPoster(await jpegFresh(), name); prem.used(); } finally { setBusy(false); } }} className="btn-ghost flex-1">
          <Download size={18} /> Save
        </button>
      </div>
      )}
      {msg && <p className="mt-3 text-center text-[13px] font-semibold text-steel-500">{msg}</p>}
      <label className="metal-card mt-4 block p-4">
        <span className="mb-1 block text-[13px] font-semibold text-steel-500">Title</span>
        <input className="field !py-2.5" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
      </label>
      <p className="mt-3 text-center text-[12px] text-steel-500">Teams, points and the bracket come from your matches and update as results come in. A1 = winner of Pool A, B2 = runner-up of Pool B.</p>
    </div>
  );
}
