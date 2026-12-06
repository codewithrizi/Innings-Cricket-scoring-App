import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

/** Save a poster (data URL) to a file and open the share sheet (WhatsApp, Gallery…). */
export async function shareImage(dataUrl: string, name: string): Promise<void> {
  const path = `${FileSystem.cacheDirectory}${name.replace(/[^a-z0-9_-]/gi, "_")}.jpg`;
  await FileSystem.writeAsStringAsync(path, dataUrl.split(",")[1] ?? "", { encoding: FileSystem.EncodingType.Base64 });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path, { mimeType: "image/jpeg", dialogTitle: "Share poster" });
}
