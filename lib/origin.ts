/**
 * The origin the visitor actually sees, for building absolute redirect URLs.
 *
 * Self-hosted, Next's standalone server listens on HOSTNAME=0.0.0.0:3000 behind the
 * reverse proxy, so `new URL(req.url).origin` comes out as http://0.0.0.0:3000 and a
 * redirect built from it sends the phone nowhere. On Vercel req.url was already the
 * public host, which is why this never showed up there.
 *
 * Order: the configured canonical URL, then the proxy's forwarded host, then req.url.
 * Edge-safe (used from middleware): only URL and headers.
 */
export function publicOrigin(req: Request): string {
  const configured = process.env.AUTH_URL || process.env.NEXT_PUBLIC_SERVER_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      /* fall through */
    }
  }
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(",")[0].trim();
  if (host && !host.startsWith("0.0.0.0") && !host.startsWith("127.0.0.1") && !host.startsWith("localhost")) {
    const proto = (req.headers.get("x-forwarded-proto") ?? "https").split(",")[0].trim();
    return `${proto}://${host}`;
  }
  return new URL(req.url).origin;
}
