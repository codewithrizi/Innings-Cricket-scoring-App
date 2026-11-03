"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell } from "lucide-react";
import { getFunReminders, setFunReminders } from "@/app/push-actions";

/** On/off for the weekend "let's play tonight" reminders (match alerts always come). */
export default function FunReminders() {
  const [on, setOn] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    void getFunReminders().then(setOn);
  }, []);
  if (on === null) return null;
  return (
    <label className="metal-card m-4 flex items-center gap-3 p-4">
      <Bell size={18} className="text-pitch-deep" />
      <span className="flex-1">
        <span className="block text-[15px] font-semibold text-ink">Weekend reminders</span>
        <span className="block text-[12px] text-steel-500">“Saturday night = cricket night” and tips. Your match alerts always come.</span>
      </span>
      <input
        type="checkbox"
        className="h-5 w-5 accent-[#16A34A]"
        checked={on}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.checked;
          setOn(v);
          start(() => setFunReminders(v));
        }}
      />
    </label>
  );
}
