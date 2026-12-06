import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Public settings the native app reads at start (Google's web client id is public, not a secret). */
export async function GET() {
  return NextResponse.json(
    { googleWebClientId: process.env.GOOGLE_ANDROID_WEB_CLIENT_ID || process.env.AUTH_GOOGLE_ID || null, minVersion: process.env.NATIVE_MIN_VERSION || null },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
