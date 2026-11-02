"use client";

/** Send a crash report (message, stack, page) — no personal data. */
export function reportClientError(err: unknown, extra?: string): void {
  try {
    const e = err as { message?: string; stack?: string; digest?: string } | undefined;
    const message = `${e?.message ?? String(err)}${extra ? ` [${extra}]` : ""}`;
    const body = JSON.stringify({ message, stack: e?.stack ?? e?.digest ?? "", url: location.pathname + location.search, buildId: (window as unknown as { __NEXT_DATA__?: { buildId?: string } }).__NEXT_DATA__?.buildId });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/client-error", new Blob([body], { type: "application/json" }));
    else void fetch("/api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
  } catch {
    /* ignore */
  }
}

/** After a new release, an old page can ask for files that no longer exist: reload once to get the new version. */
export function isStaleBuildError(err: unknown): boolean {
  const m = String((err as { message?: string })?.message ?? err ?? "");
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(m);
}

export function reloadOnceForStaleBuild(): boolean {
  try {
    const k = "innings:stale-reload";
    const last = Number(sessionStorage.getItem(k) ?? 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(k, String(Date.now()));
    location.reload();
    return true;
  } catch {
    return false;
  }
}
