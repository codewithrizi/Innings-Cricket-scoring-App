"use client";

import { useActionState, useState } from "react";
import { loginWithPhone, registerWithPhone, type ActionState } from "@/app/actions";
import UsernameField from "@/components/UsernameField";

export default function PhoneAuthForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [loginState, loginAction, loginPending] = useActionState<ActionState, FormData>(loginWithPhone, undefined);
  const [regState, regAction, regPending] = useActionState<ActionState, FormData>(registerWithPhone, undefined);
  const state = mode === "login" ? loginState : regState;
  const pending = mode === "login" ? loginPending : regPending;

  return (
    <div className="metal-card p-4">
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-black/[0.04] p-1">
        {(["login", "register"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-lg py-2 text-[13px] font-semibold ${mode === m ? "bg-white text-ink shadow-metal" : "text-steel-500"}`}>
            {m === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <form action={mode === "login" ? loginAction : regAction} className="space-y-3">
        <input type="hidden" name="next" value={next} />
        {mode === "register" && (
          <>
            <input name="name" required minLength={2} autoComplete="name" placeholder="Full name" className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <UsernameField value={username} onChange={setUsername} required nameHint={fullName} />
          </>
        )}
        <input name="phone" type="tel" inputMode="tel" required autoComplete="tel" placeholder="Phone number (03XX XXXXXXX)" className="field" />
        <input name="password" type="password" required minLength={6} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="Password" className="field" />
        {state?.error && <p className="rounded-xl bg-leather/10 px-3 py-2 text-[13px] text-leather">{state.error}</p>}
        <button disabled={pending} className="btn-primary w-full">
          {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
        </button>
      </form>
    </div>
  );
}
