"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, ImageIcon, Loader2 } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import AwardPoster, { type AwardInput } from "@/components/AwardPoster";
import { awardPhotos, potmPosterAllowed } from "@/app/award-actions";
import { awardChips, matchPerformers } from "@/lib/awards";
import { renderScorecard } from "@/lib/scorecard-image";
import { dataUrlBytes, jpegToPdf } from "@/lib/pdf";
import { isCancel, loadImg, posterFonts, shareBlob, sharePoster } from "@/lib/poster-share";
import { loadMatch } from "@/lib/local-matches";
import { useFeatures } from "@/lib/use-features";
import { replay, type MatchSetup, type MatchState, type ScoringEvent } from "@/lib/scoring-engine";
import type { Pic } from "@/lib/poster-bg";

type Snap = { setup: MatchSetup; events: ScoringEvent[]; tournament?: { id: string; title: string } | null };

export default function MatchSharePage() {
  const { id } = useParams<{ id: string }>();
  const [snap, setSnap] = useState<Snap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, { photo: string | null; cut: string | null }>>({});
  const [pick, setPick] = useState(0);
  const [card, setCard] = useState<string | null>(null);
  const [busy, setBusy] = useState<"img" | "pdf" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const cardCanvas = useRef<HTMLCanvasElement | null>(null);
  const feat = useFeatures();
  const [potmOk, setPotmOk] = useState<boolean | null>(null);
  useEffect(() => {
    void potmPosterAllowed(id).then(setPotmOk).catch(() => setPotmOk(false));
  }, [id]);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`/api/live/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (r.ok) return setSnap((await r.json()) as Snap);
      } catch {
        /* offline */
      }
      const l = loadMatch(id);
      if (l) setSnap({ setup: l.setup, events: l.events });
      else setError("Match not found.");
    })();
  }, [id]);

  const state: MatchState | null = useMemo(() => {
    if (!snap) return null;
    try {
      return replay(snap.setup, snap.events);
    } catch {
      return null;
    }
  }, [snap]);

  const performers = useMemo(() => (snap && state ? matchPerformers({ id, status: "COMPLETED", setup: snap.setup, events: snap.events }) : []), [snap, state, id]);
  const done = state?.phase === "COMPLETED";

  useEffect(() => {
    const ids = performers.map((p) => p.userId).filter((x): x is string => !!x);
    if (ids.length) void awardPhotos(ids).then(setPhotos).catch(() => undefined);
  }, [performers]);

  // Scorecard image
  useEffect(() => {
    if (!state) return;
    let live = true;
    (async () => {
      await posterFonts();
      const [la, lb, glyph] = await Promise.all([
        state.setup.teamA.logoUrl ? loadImg(state.setup.teamA.logoUrl) : null,
        state.setup.teamB.logoUrl ? loadImg(state.setup.teamB.logoUrl) : null,
        loadImg("/brand/glyph-gold.png"),
      ]);
      if (!live) return;
      const logos: Record<string, Pic | null> = { [state.setup.teamA.id]: la, [state.setup.teamB.id]: lb };
      const top = done && feat?.potm ? performers[0] : null;
      const c = renderScorecard(state, { tournament: snap?.tournament?.title ?? null, potm: top ? { name: top.name, line: top.line } : null, logos, glyph });
      cardCanvas.current = c;
      setCard(c.toDataURL("image/jpeg", 0.9));
    })();
    return () => {
      live = false;
    };
  }, [state, performers, done, snap, feat]);

  const award = performers[pick] ?? null;
  const input: AwardInput | null = useMemo(() => {
    if (!state || !award) return null;
    const t = [state.setup.teamA, state.setup.teamB].find((x) => x.name === award.team) ?? state.setup.teamA;
    const ph = award.userId ? photos[award.userId] : undefined;
    return {
      kicker: "PLAYER OF THE",
      headline: "MATCH",
      name: award.name,
      team: t.name,
      teamShort: t.shortName,
      color: t.color || "#0b6b4e",
      teamLogo: t.logoUrl ?? null,
      photo: ph?.photo ?? null,
      cut: ph?.cut ?? null,
      stats: awardChips(award),
      event: [`${state.setup.teamA.shortName} vs ${state.setup.teamB.shortName}`, snap?.tournament?.title].filter(Boolean).join(" · "),
      note: state.result?.summary ?? "",
      fileName: `potm-${award.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    };
  }, [state, award, photos, snap]);

  const base = (snap?.setup.title || "scorecard").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);

  async function shareImg() {
    if (!card) return;
    setBusy("img");
    setMsg(null);
    try {
      setMsg(await sharePoster(card, `${base}-scorecard.jpg`, snap?.setup.title ?? "Scorecard"));
    } catch (e) {
      if (!isCancel(e)) setMsg((e as Error)?.message || "Couldn't share.");
    } finally {
      setBusy(null);
    }
  }
  async function sharePdf() {
    const c = cardCanvas.current;
    if (!c || !card) return;
    setBusy("pdf");
    setMsg(null);
    try {
      const pdf = jpegToPdf(dataUrlBytes(card), c.width, c.height);
      setMsg(await shareBlob(pdf, `${base}-scorecard.pdf`, snap?.setup.title ?? "Scorecard"));
    } catch (e) {
      if (!isCancel(e)) setMsg((e as Error)?.message || "Couldn't share.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="pb-10">
      <PageHeader title="Share match" subtitle={snap?.setup.title} back={`/match/${id}`} />
      {error && <p className="p-6 text-center text-[15px] text-steel-700">{error}</p>}
      {!error && !state && (
        <div className="flex justify-center p-10">
          <Loader2 className="animate-spin text-pitch-deep" />
        </div>
      )}
      {state && feat && !feat.scorecardShare && !feat.potm && <p className="p-6 text-center text-[15px] text-steel-700">Sharing is switched off right now.</p>}
      {state && feat && (
        <div className="space-y-6 px-4 pt-4">
          {feat.scorecardShare && <section>
            <h2 className="text-[18px] font-bold text-ink">Scorecard</h2>
            <p className="mt-0.5 text-[13px] text-steel-500">Both innings with batting, bowling, extras and fall of wickets.</p>
            <div className="mt-3 max-h-[60vh] overflow-y-auto rounded-2xl border border-black/10 bg-white">
              {card ? <img src={card} alt="Scorecard" className="block w-full" /> : <div className="flex justify-center p-10"><Loader2 className="animate-spin text-pitch-deep" /></div>}
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={!card || !!busy} onClick={() => void shareImg()} className="btn-primary flex-1">
                {busy === "img" ? <Loader2 size={18} className="animate-spin" /> : <ImageIcon size={18} />} Share image
              </button>
              <button type="button" disabled={!card || !!busy} onClick={() => void sharePdf()} className="btn-ghost flex-1">
                {busy === "pdf" ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />} Share PDF
              </button>
            </div>
            {msg && <p className="mt-2 text-center text-[13px] text-steel-700">{msg}</p>}
          </section>}

          {feat.potm && potmOk && <section>
            <h2 className="text-[18px] font-bold text-ink">Player of the Match poster</h2>
            {!done ? (
              <p className="mt-1 text-[14px] text-steel-500">The poster is ready as soon as the match finishes.</p>
            ) : !input ? (
              <p className="mt-1 text-[14px] text-steel-500">No standout performance to show for this match.</p>
            ) : (
              <>
                <p className="mt-0.5 text-[13px] text-steel-500">Best performer of the winning team. Tap another player to change it.</p>
                <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-3">
                  {performers.map((p, i) => (
                    <button key={`${p.team}-${p.name}`} type="button" onClick={() => setPick(i)} className={`shrink-0 rounded-xl border px-3 py-2 text-left ${pick === i ? "border-pitch bg-pitch/10" : "border-black/10 bg-white"}`}>
                      <span className="block text-[14px] font-semibold text-ink">{i === 0 ? "⭐ " : ""}{p.name}</span>
                      <span className="block text-[12px] text-steel-500">{p.line} · {p.points} pts</span>
                    </button>
                  ))}
                </div>
                <AwardPoster input={input} />
              </>
            )}
          </section>}
        </div>
      )}
    </div>
  );
}
