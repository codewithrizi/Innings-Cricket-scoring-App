import { signIn, googleEnabled } from "@/auth";
import { validChallenge } from "@/lib/app-auth";

export const dynamic = "force-dynamic";

/** Opened in a Chrome tab by the Android app: starts Google sign-in there. */
export async function GET(req: Request) {
  const c = new URL(req.url).searchParams.get("c");
  if (!googleEnabled || !validChallenge(c)) {
    return new Response("Google sign-in is not available.", { status: 400 });
  }
  await signIn("google", { redirectTo: `/api/app-auth/finish?c=${c}` });
  return new Response(null, { status: 204 });
}
