"use client";

import { uploadPoster } from "@/app/poster-actions";

/** Same-origin copy of a stored photo so the canvas can be exported. */
export function proxied(u: string) {
  return /^https?:\/\//.test(u) ? `/api/img?u=${encodeURIComponent(u)}` : u;
}

export function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = proxied(src);
  });
}

export async function posterFonts() {
  await Promise.all([document.fonts.load('800 40px "Barlow Condensed"'), document.fonts.load('800 20px "Manrope Variable"'), document.fonts.load('italic 800 20px "Manrope Variable"')]).catch(() => undefined);
}

export function downloadPoster(dataUrl: string, name: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

type Cap = { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean };

/** Share sheet in the app (or browser); older app builds open the poster to long-press and save. Returns a note to show, if any. */
export async function sharePoster(dataUrl: string, name: string, title: string): Promise<string | null> {
  const cap = (window as unknown as { Capacitor?: Cap }).Capacitor;
  if (cap?.isNativePlatform?.() && cap.isPluginAvailable?.("Share") && cap.isPluginAvailable?.("Filesystem")) {
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const f = await Filesystem.writeFile({ path: name, data: dataUrl.split(",")[1], directory: Directory.Cache });
    await Share.share({ title, files: [f.uri] });
    return null;
  }
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], name, { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return null;
  }
  if (cap?.isNativePlatform?.()) {
    const r = await uploadPoster(dataUrl);
    if (!r.url) throw new Error(r.error);
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url: r.url, toolbarColor: "#006A4E" });
    return "Long-press the poster to save or share it.";
  }
  downloadPoster(dataUrl, name);
  return null;
}

/** Share or save any file (PDF etc.) the same way as posters. */
export async function shareBlob(blob: Blob, name: string, title: string): Promise<string | null> {
  const cap = (window as unknown as { Capacitor?: Cap }).Capacitor;
  if (cap?.isNativePlatform?.() && cap.isPluginAvailable?.("Share") && cap.isPluginAvailable?.("Filesystem")) {
    const b64: string = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(",")[1]);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const f = await Filesystem.writeFile({ path: name, data: b64, directory: Directory.Cache });
    await Share.share({ title, files: [f.uri] });
    return null;
  }
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return null;
  }
  const url = URL.createObjectURL(blob);
  downloadPoster(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return null;
}

export function isCancel(e: unknown) {
  return (e as Error)?.name === "AbortError" || /cancel/i.test(String((e as Error)?.message));
}
