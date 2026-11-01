import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** Navy app bar — the light content canvas starts right below it. */
export default function PageHeader({ title, subtitle, action, back, children }: { title: string; subtitle?: string; action?: React.ReactNode; back?: string; children?: React.ReactNode }) {
  return (
    <header className="navy-band px-4 pb-4 pt-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {back && (
            <Link href={back} aria-label="Back" className="-ml-1 rounded-full p-1.5 text-white/90 active:bg-white/10">
              <ArrowLeft size={22} />
            </Link>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-[21px] font-bold leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-[13px] text-white/60">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </header>
  );
}
