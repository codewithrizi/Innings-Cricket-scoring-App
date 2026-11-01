"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

/** Big, copyable public id (Player ID / Team ID) with a WhatsApp share. */
export default function ShareCode({ label, code, shareText, dark = false }: { label: string; code: string; shareText: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={`rounded-2xl p-4 ${dark ? "bg-white/10" : "border border-black/10 bg-white"}`}>
      <p className={`text-[12px] font-semibold ${dark ? "text-white/60" : "text-steel-500"}`}>{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <span className={`display min-w-0 flex-1 break-all font-extrabold ${code.length > 12 ? "text-[22px]" : "text-[30px] tracking-wide"} ${dark ? "text-mint" : "text-ink"}`}>{code}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          aria-label={`Copy ${label}`}
          className={`rounded-xl p-2.5 ${dark ? "bg-white/10 text-white" : "bg-canvas text-ink"}`}
        >
          {copied ? <Check size={18} /> : <Copy size={18} />}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${shareText}: ${code}`)}`} target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp" className="rounded-xl bg-[#25D366] p-2.5 text-white">
          <MessageCircle size={18} />
        </a>
      </div>
    </div>
  );
}
