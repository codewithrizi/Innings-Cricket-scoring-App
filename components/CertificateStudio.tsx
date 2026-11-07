"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, FileText, Loader2, Share2 } from "lucide-react";
import { CERT_H, CERT_TEMPLATES, CERT_W, drawCertificate, type CertTpl } from "@/lib/certificate";
import type { Pic } from "@/lib/poster-bg";
import { dataUrlBytes, jpegToPdf } from "@/lib/pdf";
import { downloadPoster, isCancel, loadImg, posterFonts, shareBlob, sharePoster } from "@/lib/poster-share";

export interface CertPreset {
  id: string;
  label: string;
  award: string;
  name: string;
  line: string;
}

export default function CertificateStudio({ presets, event, date, signName, logo, fileBase }: { presets: CertPreset[]; event: string; date: string; signName: string; logo: string | null; fileBase: string }) {
  const [pick, setPick] = useState(presets[0]?.id ?? "custom");
  const preset = presets.find((p) => p.id === pick);
  const [award, setAward] = useState(preset?.award ?? "");
  const [name, setName] = useState(preset?.name ?? "");
  const [line, setLine] = useState(preset?.line ?? "");
  const [sign, setSign] = useState(signName);
  const [tpl, setTpl] = useState<CertTpl>("gold");
  const [pics, setPics] = useState<{ logo: Pic | null; glyph: Pic | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    void (async () => {
      await posterFonts();
      const [l, g] = await Promise.all([logo ? loadImg(logo) : null, loadImg("/brand/glyph-gold.png")]);
      setPics({ logo: l, glyph: g });
    })();
  }, [logo]);

  useEffect(() => {
    const p = presets.find((x) => x.id === pick);
    if (!p) return;
    setAward(p.award);
    setName(p.name);
    setLine(p.line);
  }, [pick, presets]);

  const data = useMemo(() => ({ heading: "Certificate of achievement", award, name: name || "Name", line, event, date, signName: sign, signRole: "Organiser", logo: pics?.logo ?? null, glyph: pics?.glyph ?? null }), [award, name, line, event, date, sign, pics]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !pics) return;
    c.width = CERT_W;
    c.height = CERT_H;
    drawCertificate(c.getContext("2d")!, data, tpl);
  }, [data, tpl, pics]);

  const jpeg = () => canvas.current!.toDataURL("image/jpeg", 0.92);
  const file = `${fileBase}-${(name || "certificate").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const run = async (kind: string, fn: () => Promise<string | null | void>) => {
    setBusy(kind);
    setMsg(null);
    try {
      const r = await fn();
      if (r) setMsg(r);
    } catch (e) {
      if (!isCancel(e)) setMsg((e as Error)?.message || "Couldn't share.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {[...presets, { id: "custom", label: "Custom" }].map((p) => (
          <button key={p.id} type="button" onClick={() => setPick(p.id)} className={`shrink-0 rounded-xl border px-4 py-2.5 text-[14px] font-semibold ${pick === p.id ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        {CERT_TEMPLATES.map((t) => (
          <button key={t.id} type="button" onClick={() => setTpl(t.id)} className={`flex-1 rounded-xl border py-2 text-[13px] font-semibold ${tpl === t.id ? "border-navy bg-navy text-white" : "border-black/10 bg-white text-ink"}`}>
            {t.name}
          </button>
        ))}
      </div>
      <div className="relative overflow-hidden rounded-2xl bg-black/5 shadow-metal">
        <canvas ref={canvas} className="block h-auto w-full" />
        {!pics && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60">
            <Loader2 className="animate-spin text-pitch-deep" />
          </div>
        )}
      </div>
      <input className="field" placeholder="Award, e.g. Winners" value={award} onChange={(e) => setAward(e.target.value)} aria-label="Award" />
      <input className="field" placeholder="Name of the team or player" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />
      <input className="field" placeholder="Line under the name" value={line} onChange={(e) => setLine(e.target.value)} aria-label="Line under the name" />
      <input className="field" placeholder="Organiser name (signature)" value={sign} onChange={(e) => setSign(e.target.value)} aria-label="Organiser name" />
      <div className="grid grid-cols-3 gap-2">
        <button type="button" disabled={!pics || !!busy} onClick={() => void run("img", () => sharePoster(jpeg(), `${file}.jpg`, `${award} — ${name}`))} className="btn-primary !px-2">
          {busy === "img" ? <Loader2 size={17} className="animate-spin" /> : <Share2 size={17} />} Share
        </button>
        <button type="button" disabled={!pics || !!busy} onClick={() => void run("pdf", () => shareBlob(jpegToPdf(dataUrlBytes(jpeg()), CERT_W, CERT_H), `${file}.pdf`, `${award} — ${name}`))} className="btn-ghost !px-2">
          {busy === "pdf" ? <Loader2 size={17} className="animate-spin" /> : <FileText size={17} />} PDF
        </button>
        <button type="button" disabled={!pics} onClick={() => downloadPoster(jpeg(), `${file}.jpg`)} className="btn-ghost !px-2">
          <Download size={17} /> Save
        </button>
      </div>
      {msg && <p className="text-center text-[13px] text-steel-700">{msg}</p>}
    </div>
  );
}
