"use client";

import Link from "next/link";
import { Crown, Loader2, PlayCircle } from "lucide-react";

/** "Watch a video to unlock" for premium templates and live streams, with the Pro option under it. */
export default function UnlockVideo({ watching, onUnlock, label = "Watch a video to unlock", note, proLink = true }: { watching: boolean; onUnlock: () => void; label?: string; note?: string; proLink?: boolean }) {
  return (
    <div>
      <button type="button" disabled={watching} onClick={onUnlock} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F2C94C] py-3 text-[15px] font-bold text-[#1a1405] active:scale-[.98] disabled:opacity-60">
        {watching ? <Loader2 size={18} className="animate-spin" /> : <PlayCircle size={19} />} {watching ? "Loading video…" : label}
      </button>
      {note && <p className="mt-1.5 text-center text-[12px] text-steel-500">{note}</p>}
      {proLink && (
        <Link href="/pro" className="mt-2 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-link">
          <Crown size={14} /> Get Pro: every poster, no ads
        </Link>
      )}
    </div>
  );
}
