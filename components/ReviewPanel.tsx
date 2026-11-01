"use client";

import { useActionState, useState } from "react";
import { Check, X } from "lucide-react";
import { reviewTeam, type FormResult } from "@/app/team-actions";

/** Tournament admin: approve, or send back with a note the captain will see. */
export default function ReviewPanel({ teamId }: { teamId: string }) {
  const [approveState, approve, approving] = useActionState<FormResult, FormData>(reviewTeam.bind(null, teamId, "APPROVE"), undefined);
  const [rejectState, reject, rejecting] = useActionState<FormResult, FormData>(reviewTeam.bind(null, teamId, "REJECT"), undefined);
  const [showReject, setShowReject] = useState(false);
  const msg = approveState ?? rejectState;
  return (
    <div className="space-y-2">
      {!showReject ? (
        <div className="grid grid-cols-2 gap-2">
          <form action={approve}>
            <button disabled={approving} className="btn-primary w-full !py-3">
              <Check size={17} /> Approve
            </button>
          </form>
          <button type="button" onClick={() => setShowReject(true)} className="btn-ghost !py-3 text-leather">
            <X size={17} /> Request changes
          </button>
        </div>
      ) : (
        <form action={reject} className="space-y-2">
          <textarea name="note" required minLength={3} rows={3} className="field" placeholder="What should the captain change? e.g. Add player photos, remove duplicate names" />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setShowReject(false)} className="btn-ghost !py-3">
              Cancel
            </button>
            <button disabled={rejecting} className="inline-flex items-center justify-center rounded-xl bg-leather py-3 text-[15px] font-bold text-white">
              Send back
            </button>
          </div>
        </form>
      )}
      {msg?.error && <p className="text-[13px] text-leather">{msg.error}</p>}
      {msg?.ok && <p className="text-[13px] text-pitch-deep">{msg.ok}</p>}
    </div>
  );
}
