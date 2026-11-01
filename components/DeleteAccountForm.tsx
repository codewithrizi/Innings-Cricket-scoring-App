"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { deleteAccount, type ActionResult } from "@/app/player-actions";

export default function DeleteAccountForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(deleteAccount, undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-[14px] text-ink">
        Type <strong>DELETE</strong> to confirm
        <input name="confirm" autoComplete="off" className="field mt-2" placeholder="DELETE" />
      </label>
      {state?.error && <p className="text-[13px] text-leather">{state.error}</p>}
      <button disabled={pending} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-leather px-5 py-3.5 text-[15px] font-bold text-white disabled:opacity-50">
        <Trash2 size={17} /> {pending ? "Deleting…" : "Delete my account permanently"}
      </button>
    </form>
  );
}
