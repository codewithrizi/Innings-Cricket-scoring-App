import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

/**
 * Pick a photo from the gallery (or camera), square-crop and resize to 1080px so posters stay sharp.
 * Returns a data URL the server stores as an image, or null when cancelled.
 */
export async function pickPhoto(opts: { camera?: boolean; square?: boolean } = {}): Promise<string | null> {
  const perm = opts.camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await (opts.camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync)({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: opts.square === false ? undefined : [1, 1],
    quality: 1,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  const out = await ImageManipulator.manipulateAsync(a.uri, (a.width ?? 0) > 1080 ? [{ resize: { width: 1080 } }] : [], { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG, base64: true });
  return out.base64 ? `data:image/jpeg;base64,${out.base64}` : null;
}
