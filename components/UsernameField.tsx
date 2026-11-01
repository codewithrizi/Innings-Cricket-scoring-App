"use client";

import { useEffect, useState } from "react";
import { AtSign, Check, X } from "lucide-react";
import { checkUsername } from "@/app/player-actions";
import { USERNAME_HINT, cleanUsername } from "@/lib/username";

/** Username input with a live "available / taken" check. The username is the player's public ID. */
export default function UsernameField({ name = "username", value, onChange, required }: { name?: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  const [check, setCheck] = useState<{ ok: boolean; message: string } | null>(null);
  const clean = cleanUsername(value);

  useEffect(() => {
    if (!clean) return setCheck(null);
    let live = true;
    const t = setTimeout(async () => {
      const res = await checkUsername(clean).catch(() => null);
      if (live) setCheck(res);
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [clean]);

  return (
    <div>
      <div className="relative">
        <AtSign size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-steel-500" />
        <input
          name={name}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\s/g, "").toLowerCase())}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={21}
          placeholder="username"
          aria-label="Username"
          aria-describedby="username-help"
          className="field !pl-10 !pr-10"
        />
        {check && (check.ok ? <Check size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-pitch" /> : <X size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-leather" />)}
      </div>
      <p id="username-help" className={`mt-1 px-1 text-[12px] ${check ? (check.ok ? "text-pitch-deep" : "text-leather") : "text-steel-500"}`}>
        {check?.message || `This is your Player ID. ${USERNAME_HINT}.`}
      </p>
    </div>
  );
}
