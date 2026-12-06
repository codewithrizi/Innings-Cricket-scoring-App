import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { action, currentSession } from "./api";
import { appPath } from "./links";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Ask for notification permission and give the server this phone's FCM token (same as the old app). */
export async function registerPush(ask = true): Promise<boolean> {
  if (!currentSession()) return false;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", { name: "Innings", importance: Notifications.AndroidImportance.HIGH });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted" && ask) status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return false;
    const token = await Notifications.getDevicePushTokenAsync();
    if (typeof token.data === "string") await action("push.savePushToken", token.data);
    return true;
  } catch {
    return false;
  }
}

let wired = false;
/** Tapping a notification opens the screen it is about (the server sends a website path in data.url). */
export function wirePushTaps(): void {
  if (wired) return;
  wired = true;
  const open = (r: Notifications.NotificationResponse | null) => {
    const url = (r?.notification.request.content.data as { url?: string } | undefined)?.url;
    if (url) router.push(appPath(url.replace(/^https?:\/\/[^/]+/, "")));
  };
  void Notifications.getLastNotificationResponseAsync().then(open);
  Notifications.addNotificationResponseReceivedListener(open);
}
