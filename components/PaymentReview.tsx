"use client";

import { useState, useTransition } from "react";
import { setPaymentStatus } from "@/app/registration-actions";
import { PAYMENT_LABEL } from "@/lib/registration";

/** Organiser: see the team's payment proof and confirm it. */
export default function PaymentReview({ entryId, status, paymentRef, proofUrl, fee }: { entryId: string; status: string; paymentRef: string | null; proofUrl: string | null; fee: string }) {
  const [cur, setCur] = useState(status);
  const [big, setBig] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (s: "NONE" | "PAID" | "WAIVED") =>
    start(async () => {
      const r = await setPaymentStatus(entryId, s);
      if (r.ok) setCur(s);
      setMsg(r.error ?? null);
    });
  return (
    <div className="space-y-2 rounded-xl bg-[#FFF8E1] p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-bold text-ink">Entry fee {fee}</p>
        <span className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${cur === "PAID" || cur === "WAIVED" ? "bg-pitch/15 text-pitch-deep" : cur === "CLAIMED" ? "bg-amberx/20 text-amberx-soft" : "bg-leather/10 text-leather"}`}>{PAYMENT_LABEL[cur] ?? cur}</span>
      </div>
      {paymentRef && (
        <p className="text-[13px] text-ink">
          Transaction ID: <span className="font-bold tabular">{paymentRef}</span>
        </p>
      )}
      {proofUrl && (
        <button type="button" onClick={() => setBig(!big)} className="block">
          <img src={proofUrl} alt="Payment screenshot" className={`rounded-lg border border-black/10 ${big ? "w-full" : "h-24 w-auto"}`} />
          <span className="text-[12px] font-semibold text-link">{big ? "Smaller" : "Tap to enlarge screenshot"}</span>
        </button>
      )}
      {!paymentRef && !proofUrl && <p className="text-[13px] text-steel-700">No payment proof sent.</p>}
      <div className="flex gap-2">
        {cur !== "PAID" && (
          <button type="button" disabled={pending} onClick={() => set("PAID")} className="flex-1 rounded-lg bg-pitch py-2 text-[13px] font-bold text-white">
            Payment received
          </button>
        )}
        {cur !== "WAIVED" && (
          <button type="button" disabled={pending} onClick={() => set("WAIVED")} className="flex-1 rounded-lg border border-black/15 bg-white py-2 text-[13px] font-bold text-ink">
            Waive fee
          </button>
        )}
        {(cur === "PAID" || cur === "WAIVED") && (
          <button type="button" disabled={pending} onClick={() => set("NONE")} className="flex-1 rounded-lg border border-black/15 bg-white py-2 text-[13px] font-bold text-leather">
            Not paid
          </button>
        )}
      </div>
      {msg && <p className="text-[12px] text-leather">{msg}</p>}
    </div>
  );
}
