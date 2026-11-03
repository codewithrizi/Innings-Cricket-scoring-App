"use server";

import { storeImage } from "@/lib/storage";
import { getSessionUser } from "@/lib/session";

/** Upload a finished poster so the app can open it for saving / sharing. */
export async function uploadPoster(dataUrl: string): Promise<{ url?: string; error?: string }> {
  const s = await getSessionUser();
  if (!s) return { error: "Sign in first." };
  if (!/^data:image\/(jpeg|png);base64,/.test(dataUrl) || dataUrl.length > 7_000_000) return { error: "Poster is too big." };
  const url = await storeImage(dataUrl, "posters");
  return url && url.startsWith("http") ? { url } : { error: "Could not save the poster. Try again." };
}

/** Latest bracket + tables for the format poster (teams move up as results come in). */
export async function freshFormat(tournamentId: string) {
  const { tournamentFormat } = await import("@/lib/format-data");
  return tournamentFormat(tournamentId);
}
