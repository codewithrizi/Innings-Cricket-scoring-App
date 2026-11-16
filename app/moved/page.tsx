import Image from "next/image";
import { APP_PACKAGE } from "@/lib/app-auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Update Innings", robots: { index: false } };

const DOWNLOAD_URL = process.env.NEXT_PUBLIC_APP_DOWNLOAD_URL || `https://play.google.com/store/apps/details?id=${APP_PACKAGE}`;

/**
 * Shown by the retired deployment only (middleware.ts, MOVED_TO_URL).
 * Old APKs point at the old origin, so this is the one screen they can still
 * reach — it pushes them to the Play Store update that moves them to the new one.
 */
export default function MovedPage() {
  // Try the in-app update flow first (@capawesome/capacitor-app-update ships in the APK).
  const js = `(function(){try{var p=window.Capacitor&&window.Capacitor.Plugins;if(p&&p.AppUpdate){p.AppUpdate.getAppUpdateInfo().then(function(i){if(i&&i.updateAvailability===2){p.AppUpdate.performImmediateUpdate().catch(function(){p.AppUpdate.openAppStore()})}}).catch(function(){})}}catch(e){}})();`;
  return (
    <div className="flex min-h-[80dvh] flex-col items-center justify-center px-6 text-center">
      <script dangerouslySetInnerHTML={{ __html: js }} />
      <Image src="/logo.png" alt="Innings" width={88} height={88} className="rounded-[22px] shadow-metal" priority />
      <h1 className="mt-6 text-[26px] font-bold tracking-tight">Innings ka naya version aa gaya</h1>
      <p className="muted mt-2 max-w-[320px] text-[15px] leading-relaxed">
        Innings ab naye aur tez server par shift ho chuki hai. Aage barhne ke liye app ko update karein — aapka
        account, teams aur saara record waisa hi rahega.
      </p>
      <div className="mt-8 w-full max-w-[320px] space-y-3">
        <a href={DOWNLOAD_URL} className="btn-primary w-full">Update Innings</a>
      </div>
      <p className="mt-10 text-[11px] text-steel-700">Made with <span className="text-leather">♥</span> by codewithrizi</p>
    </div>
  );
}
