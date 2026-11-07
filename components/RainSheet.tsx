"use client";

import { useState } from "react";
import BottomSheet from "@/components/BottomSheet";
import { formatOvers, rainTarget, type MatchState, type ScoringEvent } from "@/lib/scoring-engine";

/** Rain / lost time: cut the overs, see the revised target, confirm. */
export default function RainSheet({ open, onClose, state, onCommit }: { open: boolean; onClose: () => void; state: MatchState; onCommit: (ev: ScoringEvent) => void }) {
  const bpo = state.setup.rules.ballsPerOver;
  const inn = state.innings[state.currentInningsIndex];
  const limit = Math.floor((inn.maxBalls ?? state.setup.rules.oversPerInnings * bpo) / bpo);
  const second = state.currentInningsIndex === 1;
  const [overs, setOvers] = useState("");
  const [own, setOwn] = useState("");
  const n = Math.floor(Number(overs));
  const valid = n >= 1 && n < limit && n * bpo >= inn.legalBalls;
  const auto = second && valid ? rainTarget(state, n) : null;
  return (
    <BottomSheet open={open} title="Rain / lost time: cut overs" subtitle={`This innings is ${limit} overs now. ${formatOvers(inn.legalBalls, bpo)} bowled.`} onClose={onClose}>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-[13px] font-semibold text-steel-500">New overs for {second ? "the chase" : "each side"}</span>
          <input className="field" inputMode="numeric" placeholder={`1 to ${limit - 1}`} value={overs} onChange={(e) => setOvers(e.target.value.replace(/\D/g, ""))} />
        </label>
        {!second && <p className="rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-steel-700">Both teams will bat {valid ? n : "the same"} overs. The chase target stays first-innings runs + 1.</p>}
        {second && (
          <>
            <div className="rounded-xl bg-[#FFF8E1] px-3 py-2.5">
              <p className="text-[12px] font-semibold text-[#7a5a00]">Revised target (average run-rate method)</p>
              <p className="text-[24px] font-extrabold text-ink">{auto ?? "—"}</p>
              <p className="text-[12px] text-steel-500">
                {state.innings[0].runs} runs × {valid ? n : "?"} ÷ {Math.floor((state.innings[0].maxBalls ?? state.setup.rules.oversPerInnings * bpo) / bpo)} overs + 1
              </p>
            </div>
            <label className="block">
              <span className="mb-1 block text-[13px] font-semibold text-steel-500">Or enter the umpire&apos;s / DLS target (optional)</span>
              <input className="field" inputMode="numeric" placeholder="Leave empty to use the target above" value={own} onChange={(e) => setOwn(e.target.value.replace(/\D/g, ""))} />
            </label>
          </>
        )}
        {overs !== "" && !valid && <p className="text-[13px] text-leather">Enter between {Math.max(1, Math.ceil(inn.legalBalls / bpo))} and {limit - 1} overs.</p>}
        <button
          type="button"
          disabled={!valid}
          className="btn-primary w-full"
          onClick={() => {
            onCommit({ kind: "REDUCE_OVERS", overs: n, target: second && own ? Number(own) : null });
            setOvers("");
            setOwn("");
            onClose();
          }}
        >
          Cut to {valid ? n : "…"} overs
        </button>
        <p className="text-center text-[12px] text-steel-500">Entered by mistake? Tap Undo right away.</p>
      </div>
    </BottomSheet>
  );
}
