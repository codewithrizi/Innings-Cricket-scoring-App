import { Database } from "lucide-react";

export default function DbNotice() {
  return (
    <div className="metal-card mx-4 flex gap-3 p-4">
      <Database size={20} className="mt-0.5 shrink-0 text-amberx" />
      <div>
        <p className="font-semibold">Cloud database connecting</p>
        <p className="muted mt-1 text-[13px] leading-relaxed">
          Tournaments, teams and sign-in need the Supabase connection string. Quick matches work fully offline in the meantime.
        </p>
      </div>
    </div>
  );
}
