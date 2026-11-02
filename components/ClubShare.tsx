"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

/** Share the club page (WhatsApp etc.), or copy the link where sharing isn't available. */
export default function ClubShare({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = window.location.href;
        try {
          if (navigator.share) await navigator.share({ title: name, text: `${name} on Innings: matches, stats and teams`, url });
          else {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }
        } catch {
          /* cancelled */
        }
      }}
      className="flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[14px] font-bold text-white ring-2 ring-inset ring-white/50 active:bg-white/10"
    >
      {copied ? <Check size={16} /> : <Share2 size={16} />} {copied ? "Copied" : "Share"}
    </button>
  );
}
