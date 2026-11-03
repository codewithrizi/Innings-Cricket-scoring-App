"use client";

import { Loader2, PlayCircle } from "lucide-react";

/** "Watch a video to unlock" for premium templates and live streams. */
export default function UnlockVideo({ watching, onUnlock, label = "Watch a video to unlock", note }: { watching: boolean; onUnlock: () => void; label?: string; note?: string }) {
  return (
    <div>
      <button type="button" disabled={watching} onClick={onUnlock} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F2C94C] py-3 text-[15px] font-bold text-[#1a1405] active:scale-[.98] disabled:opacity-60">
        {watching ? <Loader2 size={18} className="animate-spin" /> : <PlayCircle size={19} />} {watching ? "Loading video…" : label}
      </button>
      {note && <p className="mt-1.5 text-center text-[12px] text-steel-500">{note}</p>}
    </div>
  );
}
