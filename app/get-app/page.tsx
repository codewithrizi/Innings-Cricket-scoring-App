import Image from "next/image";
import { headers } from "next/headers";
import { safeNext, APP_PACKAGE } from "@/lib/app-auth";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Get the Innings app", robots: { index: false } };

const DOWNLOAD_URL = process.env.NEXT_PUBLIC_APP_DOWNLOAD_URL || `https://play.google.com/store/apps/details?id=${APP_PACKAGE}`;

export default async function GetAppPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  const host = (await headers()).get("host") ?? new URL(SITE.url).host;
  const openUrl = `intent://${host}${next}#Intent;scheme=https;package=${APP_PACKAGE};S.browser_fallback_url=${encodeURIComponent(DOWNLOAD_URL)};end`;
  // Older app versions: mark this WebView as the app, then continue where it was going.
  const js = `try{var c=window.Capacitor;if((c&&c.isNativePlatform&&c.isNativePlatform())||navigator.userAgent.indexOf('InningsApp')>-1){document.cookie='innings-app=1; path=/; max-age=31536000; secure; samesite=lax';location.replace(${JSON.stringify(next)})}}catch(e){}`;
  return (
    <div className="flex min-h-[80dvh] flex-col items-center justify-center px-6 text-center">
      <script dangerouslySetInnerHTML={{ __html: js }} />
      <Image src="/logo.png" alt="Innings" width={88} height={88} className="rounded-[22px] shadow-metal" priority />
      <h1 className="mt-6 text-[26px] font-bold tracking-tight">Innings works in the app</h1>
      <p className="muted mt-2 max-w-[300px] text-[15px] leading-relaxed">
        Live scores, ball-by-ball commentary, scoring, teams and tournaments are all in the Innings app for Android.
      </p>
      <div className="mt-8 w-full max-w-[320px] space-y-3">
        <a href={openUrl} className="btn-primary w-full">Open in Innings app</a>
        <a href={DOWNLOAD_URL} className="btn-ghost w-full">Download Innings</a>
      </div>
      <p className="mt-10 text-[11px] text-steel-700">Made with <span className="text-leather">♥</span> by codewithrizi</p>
    </div>
  );
}
