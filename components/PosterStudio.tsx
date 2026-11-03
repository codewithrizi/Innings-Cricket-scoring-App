"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePremium } from "@/lib/premium";
import UnlockVideo from "@/components/UnlockVideo";
import { Download, ImagePlus, Loader2, Scissors, Share2, X } from "lucide-react";
import { drawEvent, SIZES, TEMPLATES, type EventPoster, type PosterSize, type TemplateId } from "@/lib/poster-studio";
import type { Pic } from "@/lib/poster-bg";
import type { Art } from "@/lib/poster-themes";
import { cutout } from "@/lib/cutout";
import { downloadPoster, isCancel, loadImg, posterFonts, sharePoster } from "@/lib/poster-share";

export interface StudioTeam {
  name: string;
  short: string;
  color: string;
  logo: string | null;
  captainPhoto: string | null;
  /** Saved no-background copy of the captain's photo */
  captainCut?: string | null;
}

export interface StudioInput {
  kind: "tournament" | "match";
  fileName: string;
  color: string;
  logo: string | null;
  fields: { title: string; subtitle: string; presenter: string; date: string; time: string; venue: string; info: string; contact: string };
  teams?: [StudioTeam, StudioTeam];
}

const SIZE_LABEL: Record<PosterSize, string> = { post: "Post 4:5", square: "Square", story: "Status 9:16" };

/** Keep a picked hero photo sharp but small enough for the phone. */
async function readPhoto(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export default function PosterStudio({ input }: { input: StudioInput }) {
  const templates = TEMPLATES.filter((t) => t.kind === input.kind);
  const [tpl, setTpl] = useState<TemplateId>(templates[0].id);
  const [size, setSize] = useState<PosterSize>("post");
  const [f, setF] = useState(input.fields);
  const [pics, setPics] = useState<{ logo: Pic | null; glyph: Pic | null; teamLogos: (Pic | null)[]; caps: (Pic | null)[]; capCuts: (Pic | null)[] } | null>(null);
  const [heroRaw, setHeroRaw] = useState<HTMLCanvasElement | null>(null);
  const [heroCut, setHeroCut] = useState<HTMLCanvasElement | null>(null);
  const [wantCut, setWantCut] = useState(true);
  const canCapsInit = !!input.teams?.[0].captainPhoto && !!input.teams?.[1].captainPhoto;
  const [showCaps, setShowCaps] = useState(canCapsInit && !!input.teams?.[0].captainCut && !!input.teams?.[1].captainCut);
  const [heroArt, setHeroArt] = useState<Art>("trophy");
  const [capCut, setCapCut] = useState<(Pic | null)[] | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const prem = usePremium(input.kind, tpl);

  useEffect(() => {
    let live = true;
    (async () => {
      await posterFonts();
      const [logo, glyph, teamLogos, caps, capCuts] = await Promise.all([
        input.logo ? loadImg(input.logo) : null,
        loadImg("/brand/glyph-gold.png"),
        Promise.all((input.teams ?? []).map((t) => (t.logo ? loadImg(t.logo) : null))),
        Promise.all((input.teams ?? []).map((t) => (t.captainPhoto ? loadImg(t.captainPhoto) : null))),
        Promise.all((input.teams ?? []).map((t) => (t.captainCut ? loadImg(t.captainCut) : null))),
      ]);
      if (!live) return;
      setPics({ logo, glyph, teamLogos, caps, capCuts });
      if (capCuts.length === 2 && capCuts[0] && capCuts[1]) setCapCut(capCuts);
    })();
    return () => {
      live = false;
    };
  }, [input]);

  // Background removal for the hero photo
  useEffect(() => {
    if (!heroRaw || !wantCut || heroCut) return;
    let live = true;
    setWorking("Removing background…");
    cutout(heroRaw)
      .then((c) => live && setHeroCut(c))
      .catch(() => live && (setMsg("Couldn't remove the background on this phone."), setWantCut(false)))
      .finally(() => live && setWorking(null));
    return () => {
      live = false;
    };
  }, [heroRaw, wantCut, heroCut]);

  // Captains cut out for match posters
  useEffect(() => {
    if (!showCaps || capCut || !pics) return;
    let live = true;
    setWorking("Cutting out the captains…");
    Promise.all(pics.caps.map((p, i) => pics.capCuts[i] ?? (p ? cutout(p as HTMLImageElement) : null)))
      .then((c) => live && setCapCut(c))
      .catch(() => live && (setMsg("Couldn't cut out the captains on this phone."), setShowCaps(false)))
      .finally(() => live && setWorking(null));
    return () => {
      live = false;
    };
  }, [showCaps, capCut, pics]);

  const data: EventPoster | null = useMemo(() => {
    if (!pics) return null;
    const useHeroCut = wantCut && !!heroCut;
    return {
      ...f,
      color: input.color,
      logo: pics.logo,
      glyph: pics.glyph,
      hero: useHeroCut ? heroCut : heroRaw,
      heroCut: useHeroCut,
      heroArt,
      capCut: showCaps && !!capCut && !!capCut[0] && !!capCut[1],
      teams: input.teams
        ? [
            { ...input.teams[0], logo: pics.teamLogos[0] ?? null, captain: capCut?.[0] ?? null },
            { ...input.teams[1], logo: pics.teamLogos[1] ?? null, captain: capCut?.[1] ?? null },
          ]
        : undefined,
    };
  }, [pics, f, heroRaw, heroCut, wantCut, showCaps, capCut, input, heroArt]);

  useEffect(() => {
    if (data && canvas.current) drawEvent(canvas.current, data, tpl, size);
  }, [data, tpl, size]);

  const exportJpeg = () => canvas.current!.toDataURL("image/jpeg", 0.92);
  const name = `${input.fileName}-${tpl}-${size}.jpg`;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const canCaps = !!input.teams?.[0].captainPhoto && !!input.teams?.[1].captainPhoto;

  return (
    <div className="px-4 pb-10 pt-4">
      <p className="mb-2 text-[13px] font-bold text-steel-500">Template</p>
      <div className="-mx-4 grid auto-cols-max grid-flow-col grid-rows-2 gap-2 overflow-x-auto px-4 pb-1">
        {templates.map((t) => (
          <button key={t.id} type="button" onClick={() => setTpl(t.id)} className={`shrink-0 rounded-xl border px-4 py-2.5 text-[14px] font-semibold ${tpl === t.id ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
            {prem.isPremium(t.id) ? "🔒 " : ""}
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {(Object.keys(SIZES) as PosterSize[]).map((s) => (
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

      {prem.locked ? (
        <div className="mt-4">
          <UnlockVideo watching={prem.watching} onUnlock={() => void prem.unlock()} note="Premium template: one short video unlocks it for one poster." />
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
              setMsg(await sharePoster(exportJpeg(), name, f.title));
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
      {msg && <p className="mt-3 text-center text-[13px] font-semibold text-steel-500">{msg}</p>}

      <section className="metal-card mt-5 space-y-3 p-4">
        <h2 className="text-[16px] font-bold text-ink">Poster text</h2>
        <Field label={input.kind === "match" ? "Tournament or event" : "Title"} value={f.title} onChange={set("title")} />
        <Field label={input.kind === "match" ? "Headline (e.g. Final, Match day)" : "Tagline (e.g. Season 3, Night tournament)"} value={f.subtitle} onChange={set("subtitle")} />
        {input.kind === "tournament" && <Field label="Presented by" value={f.presenter} onChange={set("presenter")} />}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" type="date" value={f.date} onChange={set("date")} />
          <Field label="Time" type="time" value={f.time} onChange={set("time")} />
        </div>
        <Field label="Venue" value={f.venue} onChange={set("venue")} />
        <Field label={input.kind === "match" ? "Extra line (e.g. T10 · Tape ball)" : "Details (e.g. Entry Rs 3000 · Prize Rs 50,000)"} value={f.info} onChange={set("info")} />
        <Field label="Contact (optional)" value={f.contact} onChange={set("contact")} />
      </section>

      {input.kind === "tournament" ? (
        <section className="metal-card mt-4 p-4">
          <h2 className="text-[16px] font-bold text-ink">Main picture</h2>
          <p className="text-[13px] text-steel-500">Pick artwork, or add a player or trophy photo.</p>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {(
              [
                ["trophy", "Trophy"],
                ["bats", "Bats"],
                ["stumps", "Stumps"],
                ["ball", "Ball"],
              ] as [Art, string][]
            ).map(([k, l]) => (
              <button key={k} type="button" onClick={() => (setHeroArt(k), setHeroRaw(null), setHeroCut(null))} className={`rounded-xl border py-2 text-[13px] font-semibold ${!heroRaw && heroArt === k ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
                {l}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => fileIn.current?.click()} className="btn-ghost flex-1 !py-2.5">
              <ImagePlus size={17} /> {heroRaw ? "Change photo" : "Use my photo"}
            </button>
            {heroRaw && (
              <button type="button" aria-label="Remove photo" onClick={() => (setHeroRaw(null), setHeroCut(null))} className="rounded-xl border border-black/10 px-3">
                <X size={18} />
              </button>
            )}
          </div>
          <input
            ref={fileIn}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setHeroCut(null);
              setHeroRaw(await readPhoto(file));
            }}
          />
          {heroRaw && (
            <label className="mt-3 flex items-center gap-3">
              <Scissors size={17} className="text-pitch-deep" />
              <span className="flex-1 text-[14px] font-semibold text-ink">Remove background</span>
              <input type="checkbox" className="h-5 w-5 accent-[#16A34A]" checked={wantCut} onChange={(e) => setWantCut(e.target.checked)} />
            </label>
          )}
        </section>
      ) : (
        canCaps && (
          <label className="metal-card mt-4 flex items-center gap-3 p-4">
            <Scissors size={17} className="text-pitch-deep" />
            <span className="flex-1">
              <span className="block text-[15px] font-semibold text-ink">Show both captains</span>
              <span className="block text-[12px] text-steel-500">Their photos are cut out on the phone. Off: team logos.</span>
            </span>
            <input type="checkbox" className="h-5 w-5 accent-[#16A34A]" checked={showCaps} onChange={(e) => setShowCaps(e.target.checked)} />
          </label>
        )
      )}
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; type?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-semibold text-steel-500">{label}</span>
      <input className="field !py-2.5" type={type} value={value} onChange={onChange} maxLength={80} />
    </label>
  );
}
