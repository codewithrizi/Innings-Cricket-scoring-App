import { randomBytes } from "node:crypto";

const MAX_INLINE = 180_000; // ~180 KB data URL fallback when storage isn't configured

/**
 * Store an image chosen in the browser (already resized client-side to a data URL).
 * Uploads to the public Supabase Storage bucket "media" when a server key is present;
 * otherwise keeps the small data URL inline. Existing http(s) URLs pass through.
 */
export async function storeImage(input: string | null | undefined, folder: "teams" | "players" | "clubs" | "posters"): Promise<string | null> {
  if (!input) return null;
  if (/^https?:\/\//.test(input)) return input;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(input);
  if (!m) return null;
  const [, mime, b64] = m;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (url && key) {
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    const path = `${folder}/${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
    try {
      const res = await fetch(`${url}/storage/v1/object/media/${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": mime, "x-upsert": "false", "Cache-Control": "31536000" },
        body: Buffer.from(b64, "base64"),
      });
      if (res.ok) return `${url}/storage/v1/object/public/media/${path}`;
    } catch {
      /* fall through to inline */
    }
  }
  return input.length <= MAX_INLINE ? input : null;
}
