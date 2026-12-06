import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** Same-origin copy of a player / team photo, so the poster canvas can export it. Only our own storage and Google avatars. */
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams.get("u") ?? "";
  let target: URL;
  try {
    target = new URL(u);
  } catch {
    return new NextResponse("Bad url", { status: 400 });
  }
  const supa = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const okHost = (supa && target.host === new URL(supa).host && target.pathname.startsWith("/storage/v1/object/public/")) || /(^|\.)googleusercontent\.com$/.test(target.host);
  if (target.protocol !== "https:" || !okHost) return new NextResponse("Not allowed", { status: 403 });
  // Google profile photos are served at 96x96 by default ("...=s96-c"): on a 1080px poster that is
  // blown up 10x into blocks. The same URL with a bigger size gives a sharp copy of the same photo.
  if (/(^|\.)googleusercontent\.com$/.test(target.host)) {
    const big = target.href.replace(/=s\d+(-c)?$/, "=s1080-c");
    if (big !== target.href) target = new URL(big);
  }
  const r = await fetch(target, { cache: "force-cache" }).catch(() => null);
  const type = r?.headers.get("content-type") ?? "";
  if (!r || !r.ok || !type.startsWith("image/")) return new NextResponse("Not found", { status: 404 });
  const buf = await r.arrayBuffer();
  if (buf.byteLength > 6_000_000) return new NextResponse("Too big", { status: 413 });
  // CORS: the native app draws posters in an offline page and must be able to export the canvas
  return new NextResponse(buf, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400", "Access-Control-Allow-Origin": "*" } });
}
