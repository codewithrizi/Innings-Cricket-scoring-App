"use client";

/** Android app side of Google sign-in (see lib/app-auth.ts for the flow). */

const KEY = "innings:app-auth";

function b64url(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function isNativeShell(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.() && !!cap.isPluginAvailable?.("Browser");
}

/** Opens Google sign-in in a Chrome tab. Returns false if the app can't (old APK). */
export async function startAppGoogleLogin(next: string): Promise<boolean> {
  if (!isNativeShell()) return false;
  try {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    const challenge = b64url(digest);
    localStorage.setItem(KEY, JSON.stringify({ v: verifier, next, at: Date.now() }));
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url: `${location.origin}/api/app-auth/start?c=${challenge}`, toolbarColor: "#006A4E" });
    return true;
  } catch {
    return false;
  }
}

/** Called with innings://auth?t=… — finishes sign-in inside the app. */
export async function finishAppGoogleLogin(url: string): Promise<void> {
  let t: string | null = null;
  try {
    const u = new URL(url);
    if (u.host !== "auth" && !u.pathname.includes("auth")) return;
    t = u.searchParams.get("t");
  } catch {
    return;
  }
  if (!t) return;
  let saved: { v?: string; next?: string; at?: number } = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    localStorage.removeItem(KEY);
  } catch {}
  try {
    const { Browser } = await import("@capacitor/browser");
    await Browser.close();
  } catch {}
  if (!saved.v || Date.now() - (saved.at ?? 0) > 15 * 60 * 1000) {
    location.href = "/login?error=app";
    return;
  }
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "/api/app-auth/exchange";
  for (const [k, val] of Object.entries({ t, v: saved.v, next: saved.next ?? "/" })) {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = k;
    i.value = val;
    form.appendChild(i);
  }
  document.body.appendChild(form);
  form.submit();
}
