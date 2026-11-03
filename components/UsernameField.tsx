"use client";

import { useEffect, useRef, useState } from "react";
import { AtSign, Check, X } from "lucide-react";
import { checkUsername, suggestUsernames } from "@/app/player-actions";
import { USERNAME_HINT, cleanUsername } from "@/lib/username";

/** Username input with a live "available / taken" check. The username is the player's public ID. */
export default function UsernameField({ name = "username", value, onChange, required, nameHint }: { name?: string; value: string; onChange: (v: string) => void; required?: boolean; nameHint?: string }) {
  const [check, setCheck] = useState<{ ok: boolean; message: string } | null>(null);
  const [ideas, setIdeas] = useState<string[]>([]);
  // Only auto-fill until the player types their own
  const typed = useRef(!!value);
  const clean = cleanUsername(value);

  // Free suggestions from the name, e.g. rizwan_27
  useEffect(() => {
    const hint = (nameHint ?? "").trim();
    if (hint.replace(/[^a-z]/gi, "").length < 2) return;
    let live = true;
    const t = setTimeout(async () => {
      const list = await suggestUsernames(hint).catch(() => []);
      if (!live) return;
      setIdeas(list);
      if (!typed.current && list[0]) onChange(list[0]);
    }, 450);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nameHint]);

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
          onChange={(e) => {
            typed.current = true;
            onChange(e.target.value.replace(/\s/g, "").toLowerCase());
          }}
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
      {ideas.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {ideas.map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => {
                typed.current = true;
                onChange(u);
              }}
              className={`rounded-full border px-3 py-1 text-[13px] font-semibold ${clean === u ? "border-pitch bg-pitch/10 text-pitch-deep" : "border-black/10 bg-white text-ink"}`}
            >
              @{u}
            </button>
          ))}
        </div>
      )}
      <p id="username-help" className={`mt-1 px-1 text-[12px] ${check ? (check.ok ? "text-pitch-deep" : "text-leather") : "text-steel-500"}`}>
        {check?.message || `This is your Player ID. ${USERNAME_HINT}.`}
      </p>
    </div>
  );
}
