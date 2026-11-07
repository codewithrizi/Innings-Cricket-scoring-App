"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2, MessageCircle } from "lucide-react";

/** What the link is for, shown instead of the long web address. */
function linkName(path: string): string {
  if (path.startsWith("/join-player/")) return "Team join link";
  if (path.startsWith("/claim-team/")) return "Captain invite link";
  if (/^\/leagues\/[^/]+\/register/.test(path)) return "Team registration link";
  if (path.startsWith("/leagues/")) return "Tournament link";
  if (path.startsWith("/match/")) return "Match link";
  return "Invite link";
}

/** Copy / WhatsApp-share an invite link. Origin is resolved on the client so it always matches the deployed domain. */
export default function CopyLink({ label, path, base, shareText }: { label: string; path: string; base?: string; shareText: string }) {
  const [origin, setOrigin] = useState(base ?? "");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!base) setOrigin(window.location.origin);
  }, [base]);
  const url = `${origin}${path}`;
  return (
    <div className="mt-3 rounded-2xl border border-black/[0.08] bg-black/[0.03] p-3">
      <span className="label !text-[10px]">{label}</span>
      <p className="mt-1 flex items-center gap-1.5 text-[14px] font-semibold text-ink">
        <Link2 size={15} className="shrink-0 text-pitch" /> {linkName(path)}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-black/[0.04] py-2 text-[12px] font-semibold"
        >
          {copied ? <Check size={14} className="text-pitch" /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${shareText}: ${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366]/15 py-2 text-[12px] font-semibold text-[#25D366]"
        >
          <MessageCircle size={14} /> WhatsApp
        </a>
      </div>
    </div>
  );
}
