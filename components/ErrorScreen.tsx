"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { isStaleBuildError, reloadOnceForStaleBuild, reportClientError } from "@/lib/report-error";

/** Friendly screen instead of a blank "Application error" page. */
export default function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (isStaleBuildError(error) && reloadOnceForStaleBuild()) return;
    reportClientError(error, "boundary");
  }, [error]);
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-[18px] font-bold text-ink">Something went wrong</p>
      <p className="text-[14px] text-steel-500">Your scored matches are safe on this phone. Reload to carry on.</p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => {
            reset();
            location.reload();
          }}
          className="btn-primary"
        >
          <RotateCw size={17} /> Reload
        </button>
        <a href="/" className="btn-ghost">
          Home
        </a>
      </div>
    </div>
  );
}
