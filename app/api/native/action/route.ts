import { NextResponse } from "next/server";
import * as main from "@/app/actions";
import * as team from "@/app/team-actions";
import * as player from "@/app/player-actions";
import * as award from "@/app/award-actions";
import * as registration from "@/app/registration-actions";
import * as matchAdmin from "@/app/match-admin-actions";
import * as poster from "@/app/poster-actions";
import * as push from "@/app/push-actions";
import * as quick from "@/app/quick-actions";
import * as stream from "@/app/stream-actions";
import * as admin from "@/app/admin-actions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * The native app runs the same server functions the website's buttons and forms run.
 * Every one of them checks the signed-in user itself (session cookie sent by the app),
 * exactly as when the website calls it, so this only changes how it's called, not who may.
 *
 * Body: { name: "module.function", args: [...] }. An argument { __form: {...} } becomes FormData
 * (files: { __file: { name, type, base64 } }).
 */
const MODULES: Record<string, Record<string, unknown>> = { main, team, player, award, registration, matchAdmin, poster, push, quick, stream, admin };
// Website-only flows that make no sense from the app
const BLOCKED = new Set(["main.loginWithGoogle", "main.logout", "main.loginWithPhone", "main.registerWithPhone"]);

function toForm(obj: Record<string, unknown>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) {
    const list = Array.isArray(v) ? v : [v];
    for (const item of list) {
      if (item === null || item === undefined) continue;
      if (typeof item === "object" && "__file" in (item as object)) {
        const file = (item as { __file: { name: string; type: string; base64: string } }).__file;
        const bytes = Buffer.from(file.base64, "base64");
        f.append(k, new File([bytes], file.name || "upload.jpg", { type: file.type || "image/jpeg" }));
      } else f.append(k, typeof item === "object" ? JSON.stringify(item) : String(item));
    }
  }
  return f;
}

function revive(a: unknown): unknown {
  if (a && typeof a === "object" && !Array.isArray(a) && "__form" in (a as object)) return toForm((a as { __form: Record<string, unknown> }).__form);
  return a;
}

export async function POST(req: Request) {
  let body: { name?: unknown; args?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const name = typeof body.name === "string" ? body.name : "";
  const [mod, fn] = name.split(".");
  const f = MODULES[mod]?.[fn];
  if (typeof f !== "function" || BLOCKED.has(name)) return NextResponse.json({ error: "Unknown action" }, { status: 404 });
  const args = (Array.isArray(body.args) ? body.args : []).map(revive);
  try {
    const result = await (f as (...a: unknown[]) => Promise<unknown>)(...args);
    return NextResponse.json({ result: result ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const digest = (e as { digest?: string })?.digest ?? "";
    // redirect() inside an action: tell the app where the website would have gone
    if (digest.startsWith("NEXT_REDIRECT")) return NextResponse.json({ result: null, redirect: digest.split(";")[2] ?? "/" });
    if (digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404") || digest === "NEXT_NOT_FOUND") return NextResponse.json({ error: "Not found" }, { status: 404 });
    const msg = e instanceof Error ? e.message : "Something went wrong";
    return NextResponse.json({ error: msg.slice(0, 300) }, { status: 400 });
  }
}
