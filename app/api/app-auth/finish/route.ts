import { auth } from "@/auth";
import { APP_PACKAGE, APP_SCHEME, makeTicket, validChallenge } from "@/lib/app-auth";

export const dynamic = "force-dynamic";

/** Back from Google inside the Chrome tab: hand a one-time ticket to the app. */
export async function GET(req: Request) {
  const c = new URL(req.url).searchParams.get("c");
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid || !validChallenge(c)) {
    return page("Sign-in did not finish", "Go back to the Innings app and tap Continue with Google again.", null);
  }
  const t = await makeTicket(uid, c);
  const q = `auth?t=${encodeURIComponent(t)}`;
  const intent = `intent://${q}#Intent;scheme=${APP_SCHEME};package=${APP_PACKAGE};end`;
  return page("Signed in", "Taking you back to the Innings app…", intent);
}

function page(title: string, body: string, href: string | null) {
  const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#006A4E;color:#fff;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}a{display:inline-block;margin-top:20px;background:#E8B931;color:#062b20;font-weight:700;padding:14px 26px;border-radius:12px;text-decoration:none}h1{font-size:22px;margin:0 0 6px}p{margin:0;opacity:.85}</style></head>
<body><div><h1>${esc(title)}</h1><p>${esc(body)}</p>${href ? `<a id="go" href="${esc(href)}">Open Innings</a><script>setTimeout(function(){location.href=document.getElementById('go').href},50)</script>` : ""}</div></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" },
  });
}
