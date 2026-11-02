"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isStaleBuildError, reloadOnceForStaleBuild, reportClientError } from "@/lib/report-error";

/** Reports uncaught errors and recovers from stale-release chunk errors. */
export default function ErrorReporter() {
  const pathname = usePathname();
  // A new release can leave an open app pointing at style files that no longer exist:
  // if the page lost its styles after a navigation, load it fresh once.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (getComputedStyle(document.body).marginTop !== "0px") {
          reportClientError(new Error("styles missing after navigation"), "window");
          reloadOnceForStaleBuild();
        }
      } catch {}
    }, 700);
    return () => clearTimeout(t);
  }, [pathname]);
  useEffect(() => {
    (window as unknown as { __inningsReady?: boolean }).__inningsReady = true; // the early script stops reporting now
    const onError = (e: ErrorEvent) => {
      if (isStaleBuildError(e.error ?? e.message) && reloadOnceForStaleBuild()) return;
      reportClientError(e.error ?? e.message, "window");
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      if (isStaleBuildError(e.reason) && reloadOnceForStaleBuild()) return;
      reportClientError(e.reason, "promise");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
