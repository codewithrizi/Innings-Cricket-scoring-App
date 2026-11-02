"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogIn, PenLine } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ScoreBand } from "@/components/LiveScore";
import { loadMatch, newScorerKey, saveMatch } from "@/lib/local-matches";
import { replay, type MatchSetup, type MatchState, type ScoringEvent } from "@/lib/scoring-engine";

type Status = "loading" | "ready" | "mine" | "working" | "missing";

/** "Score this match on this phone" — the in-app way to move scoring between phones. */
export default function TakeoverPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [status, setStatus] = useState<Status>("loading");
  const [state, setState] = useState<MatchState | null>(null);
  const [error, setError] = useState<{ text: string; signIn?: boolean } | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/live/${encodeURIComponent(id)}`, { cache: "no-store" }).catch(() => null);
      if (!res || !res.ok) return setStatus("missing");
      const data = (await res.json()) as { setup: MatchSetup; events: ScoringEvent[] };
      try {
        setState(replay(data.setup, data.events));
      } catch {
        return setStatus("missing");
      }
      const local = loadMatch(id);
      if (local?.scorerKey) {
        const chk = await fetch(`/api/live/${encodeURIComponent(id)}/takeover`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ checkOnly: true, myKey: local.scorerKey }),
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
    const prev = loadMatch(id);
    const newKey = newScorerKey();
    const res = await fetch(`/api/live/${encodeURIComponent(id)}/takeover`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newKey, myKey: prev?.scorerKey }),
    }).catch(() => null);
    if (!res) {
      setStatus("ready");
      return setError({ text: "No internet. Connect and try again." });
    }
    const data = (await res.json()) as { error?: string; signIn?: boolean; setup?: MatchSetup; events?: ScoringEvent[]; tournamentId?: string | null; fixtureId?: string | null };
    if (!res.ok || !data.setup || !data.events) {
      setStatus("ready");
      return setError({ text: data.error ?? "Could not start scoring.", signIn: data.signIn });
    }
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

  const atBreak = state?.phase === "INNINGS_BREAK";
  const finished = state?.phase === "COMPLETED";
  const action = finished ? "Correct this match on this phone" : atBreak ? "Score 2nd innings on this phone" : "Score on this phone";
  return (
    <div className="pb-10">
      <PageHeader title={atBreak ? "Score 2nd innings" : "Score this match"} subtitle={state?.setup.title} back={`/match/${id}`} />
      {status === "loading" && <p className="p-6 text-steel-500">Loading match…</p>}
      {status === "missing" && (
        <div className="p-6 text-center">
          <p className="text-[16px] font-semibold text-ink">Match not found online</p>
          <p className="mt-1 text-[14px] text-steel-500">The phone that is scoring needs internet so the match can move to this phone.</p>
        </div>
      )}
      {state && status !== "missing" && status !== "loading" && (
        <>
          <ScoreBand state={state} />
          <div className="space-y-3 p-4">
            {status === "mine" ? (
              <>
                <p className="rounded-xl bg-pitch/10 px-4 py-3 text-[14px] text-pitch-deep">This phone is scoring this match.</p>
                <Link href={`/match/${id}/score`} className="btn-primary w-full">
                  Continue scoring
                </Link>
              </>
            ) : (
              <>
                <div className="metal-card p-4 text-[14px] leading-relaxed text-ink-2">
                  <p className="font-semibold text-ink">{finished ? "Admin: reopen this finished match to fix it." : atBreak ? "Your team can score the 2nd innings on this phone." : "Scoring will move to this phone."}</p>
                  <p className="mt-1">{finished ? "Use Undo to go back to the wrong ball, then score it again. The points table and stats update when the match finishes again." : "You continue from the latest ball. The other phone stops scoring and can still watch live."}</p>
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
                <button onClick={takeOver} disabled={status === "working"} className="btn-primary w-full disabled:opacity-50">
                  <PenLine size={17} /> {status === "working" ? "Starting…" : action}
                </button>
                <Link href={`/match/${id}`} className="btn-ghost w-full">
                  Just watch
                </Link>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
