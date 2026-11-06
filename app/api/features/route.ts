import { NextResponse } from "next/server";
import { getFlags } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

/** Public: which features are switched on (read by the app). */
export async function GET() {
  return NextResponse.json(await getFlags(), { headers: { "Cache-Control": "public, max-age=20" } });
}
