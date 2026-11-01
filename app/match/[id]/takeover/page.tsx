"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeftRight, LogIn } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ScoreBand } from "@/components/LiveScore";
import { loadMatch, newScorerKey, saveMatch } from "@/lib/local-matches";
import { replay, type MatchSetup, type MatchState, type ScoringEvent } from "@/lib/scoring-engine";

type Status = "loading" | "ready" | "mine" | "working" | "missing";

export default function TakeoverPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [status, setStatus] = useState<Status>("loading");
  const [state, setState] = useState<MatchState | null>(null);
  const [error, setError] = useState<{ text: string; signIn?: boolean } | null>(null);
  const [handoverKey, setHandoverKey] = useState<string | undefined>();

  useEffect(() => {
    const k = new URLSearchParams(window.location.hash.slice(1)).get("k") ?? undefined;
    setHandoverKey(k);
    if (k) history.replaceState(null, "", window.location.pathname); // keep the secret out of history
    (async () => {
      const res = await fetch(`/api/live/${encodeURIComponent(id)}`, { cache: "no-store" }).catch(() => null);
      if (!res || !res.ok) return setStatus("missing");
      const data = (await res.json()) as { setup: MatchSetup; events: ScoringEvent[] };
      try {
        setState(replay(data.setup, data.events));
      } catch {
        return setStatus("missing");
      }
      // Is this phone already the scorer?
      const local = loadMatch(id);
      if (local?.scorerKey) {
        const chk = await fetch(`/api/live/${encodeURIComponent(id)}/takeover`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ checkOnly: true, handoverKey: local.scorerKey, newKey: "" }),
        })
          .then((r) => r.json() as Promise<{ isScorer?: boolean }>)
          .catch(() => ({ isScorer: false }));
        if (chk.isScorer) return setStatus("mine");
      }
      setStatus("ready");
    })();
  }, [id]);

  const takeOver = async () => {
    setStatus("working");
    setError(null);
    const newKey = newScorerKey();
    const res = await fetch(`/api/live/${encodeURIComponent(id)}/takeover`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newKey, handoverKey }),
    }).catch(() => null);
    if (!res) {
      setStatus("ready");
      return setError({ text: "No internet. Connect and try again." });
    }
    const data = (await res.json()) as { error?: string; setup?: MatchSetup; events?: ScoringEvent[]; tournamentId?: string | null; fixtureId?: string | null };
    if (!res.ok || !data.setup || !data.events) {
      setStatus("ready");
      return setError({ text: data.error ?? "Could not take over scoring.", signIn: res.status === 401 });
    }
    const prev = loadMatch(id);
    saveMatch({
      setup: data.setup,
      events: data.events,
      scorerKey: newKey,
      tournamentId: data.tournamentId ?? null,
      fixtureId: data.fixtureId ?? null,
      createdAt: prev?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
    });
    router.replace(`/match/${id}/score`);
  };

  const title = state?.setup.title ?? "Match";
  return (
    <div className="pb-10">
      <PageHeader title="Take over scoring" subtitle={title} back={`/match/${id}`} />
      {status === "loading" && <p className="p-6 text-steel-500">Loading match…</p>}
      {status === "missing" && (
        <div className="p-6 text-center">
          <p className="text-[16px] font-semibold text-ink">Match not found online</p>
          <p className="mt-1 text-[14px] text-steel-500">The phone that is scoring needs to be online once so the match can be handed over.</p>
        </div>
      )}
      {state && status !== "missing" && status !== "loading" && (
        <>
          <ScoreBand state={state} />
          <div className="space-y-3 p-4">
            {status === "mine" ? (
              <>
                <p className="rounded-xl bg-pitch/10 px-4 py-3 text-[14px] text-pitch-deep">This phone is already scoring this match.</p>
                <Link href={`/match/${id}/score`} className="btn-primary w-full">
                  Continue scoring
                </Link>
              </>
            ) : (
              <>
                <div className="metal-card p-4 text-[14px] leading-relaxed text-ink-2">
                  <p className="font-semibold text-ink">Scoring will move to this phone.</p>
                  <p className="mt-1">You will continue from the latest ball. The other phone stops scoring straight away and can still watch the match live.</p>
                  {state.phase === "INNINGS_BREAK" && <p className="mt-2 font-semibold text-pitch-deep">Innings break: perfect time to switch.</p>}
                </div>
                {error && (
                  <div className="rounded-xl bg-leather/10 px-4 py-3 text-[14px] text-leather">
                    {error.text}
                    {error.signIn && (
                      <Link href={`/login?next=${encodeURIComponent(`/match/${id}/takeover`)}`} className="mt-2 flex items-center gap-1.5 font-semibold underline">
                        <LogIn size={15} /> Sign in
                      </Link>
                    )}
                  </div>
                )}
                <button onClick={takeOver} disabled={status === "working" || state.phase === "COMPLETED"} className="btn-primary w-full disabled:opacity-50">
                  <ArrowLeftRight size={17} /> {status === "working" ? "Taking over…" : "Take over scoring on this phone"}
                </button>
                <Link href={`/match/${id}`} className="btn-ghost w-full">
                  Just watch live
                </Link>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
