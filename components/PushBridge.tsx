"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Download, X } from "lucide-react";
import { isNativeShell } from "@/lib/app-auth-client";
import { savePushToken } from "@/app/push-actions";

type Cap = { isPluginAvailable?: (n: string) => boolean };
function markSaved() {
  try {
    const t = localStorage.getItem("innings:push-token");
    if (t) sessionStorage.setItem("innings:push-saved", t);
  } catch {}
}
const cap = () => (window as unknown as { Capacitor?: Cap }).Capacitor;

/**
 * In the Android app: asks for notification permission, registers this phone,
 * opens the right page when a notification is tapped, and offers Play Store updates.
 */
export default function PushBridge() {
  const router = useRouter();
  const pathname = usePathname();
  const [toast, setToast] = useState<{ title: string; body: string; url: string } | null>(null);
  const [update, setUpdate] = useState(false);

  useEffect(() => {
    if (!isNativeShell() || !cap()?.isPluginAvailable?.("PushNotifications")) return;
    const subs: { remove: () => Promise<void> }[] = [];
    (async () => {
      try {
        const { PushNotifications } = await import("@capacitor/push-notifications");
        await PushNotifications.createChannel({ id: "innings", name: "Innings", description: "Matches, results and reminders", importance: 4, vibration: true }).catch(() => undefined);
        subs.push(
          await PushNotifications.addListener("registration", (t) => {
            try {
              localStorage.setItem("innings:push-token", t.value);
            } catch {}
            void savePushToken(t.value).then((ok) => ok && markSaved());
          }),
        );
        subs.push(
          await PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
            const url = String(a.notification.data?.url ?? "/");
            if (url.startsWith("/")) router.push(url);
          }),
        );
        subs.push(
          await PushNotifications.addListener("pushNotificationReceived", (n) => {
            setToast({ title: n.title ?? "Innings", body: n.body ?? "", url: String(n.data?.url ?? "/") });
            setTimeout(() => setToast(null), 7000);
          }),
        );
        let perm = await PushNotifications.checkPermissions();
        if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") perm = await PushNotifications.requestPermissions();
        if (perm.receive === "granted") await PushNotifications.register();
      } catch {
        /* older app build without the plugin */
      }
    })();
    return () => subs.forEach((s) => void s.remove());
  }, [router]);

  // Link the phone to the account once signed in (sign-in can happen after the token arrives)
  useEffect(() => {
    if (!isNativeShell()) return;
    try {
      const t = localStorage.getItem("innings:push-token");
      if (t && sessionStorage.getItem("innings:push-saved") !== t) void savePushToken(t).then((ok) => ok && markSaved());
    } catch {}
  }, [pathname]);

  // Play Store update available?
  useEffect(() => {
    if (!isNativeShell() || !cap()?.isPluginAvailable?.("AppUpdate")) return;
    try {
      if (sessionStorage.getItem("innings:update-checked")) return;
      sessionStorage.setItem("innings:update-checked", "1");
    } catch {}
    (async () => {
      try {
        const { AppUpdate, AppUpdateAvailability } = await import("@capawesome/capacitor-app-update");
        const info = await AppUpdate.getAppUpdateInfo();
        if (info.updateAvailability === AppUpdateAvailability.UPDATE_AVAILABLE) setUpdate(true);
      } catch {
        /* not installed from Play */
      }
    })();
  }, []);

  async function doUpdate() {
    try {
      const { AppUpdate } = await import("@capawesome/capacitor-app-update");
      const info = await AppUpdate.getAppUpdateInfo();
      if (info.immediateUpdateAllowed) await AppUpdate.performImmediateUpdate();
      else await AppUpdate.openAppStore();
    } catch {
      setUpdate(false);
    }
  }

  return (
    <>
      {toast && (
        <button
          type="button"
          onClick={() => {
            setToast(null);
            if (toast.url.startsWith("/")) router.push(toast.url);
          }}
          className="fixed inset-x-3 top-3 z-[90] flex items-start gap-3 rounded-2xl bg-navy p-4 text-left text-white shadow-metal"
          style={{ marginTop: "env(safe-area-inset-top)" }}
        >
          <Bell size={20} className="mt-0.5 shrink-0 text-[#F2C94C]" />
          <span className="min-w-0">
            <span className="block text-[15px] font-bold">{toast.title}</span>
            <span className="block text-[13px] text-white/80">{toast.body}</span>
          </span>
        </button>
      )}
      {update && (
        <div className="fixed inset-x-3 bottom-[84px] z-[80] flex items-center gap-3 rounded-2xl bg-navy p-3.5 text-white shadow-metal">
          <Download size={20} className="shrink-0 text-[#F2C94C]" />
          <p className="min-w-0 flex-1 text-[14px] font-semibold">A new version of Innings is ready</p>
          <button type="button" onClick={doUpdate} className="rounded-full bg-[#F2C94C] px-4 py-2 text-[13px] font-bold text-[#1a1405]">
            Update
          </button>
          <button type="button" aria-label="Later" onClick={() => setUpdate(false)} className="rounded-full p-1 text-white/70">
            <X size={18} />
          </button>
        </div>
      )}
    </>
  );
}
