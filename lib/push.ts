import { prisma } from "@/lib/prisma";

/**
 * Push notifications through Firebase Cloud Messaging (HTTP v1).
 * Needs the env var FIREBASE_SERVICE_ACCOUNT: the service-account JSON from
 * Firebase console → Project settings → Service accounts (raw JSON or base64).
 * Without it every send is a quiet no-op.
 */
interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

let cached: { token: string; exp: number } | null = null;

function account(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const txt = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const j = JSON.parse(txt) as ServiceAccount;
    return j.project_id && j.client_email && j.private_key ? { ...j, private_key: j.private_key.replace(/\\n/g, "\n") } : null;
  } catch {
    return null;
  }
}

export const pushConfigured = () => !!account();

/** RS256 signature with Web Crypto (the same on Node and on Cloudflare Workers). */
async function signRs256(data: string, pem: string): Promise<string> {
  const der = Buffer.from(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""), "base64");
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(data));
  return Buffer.from(sig).toString("base64url");
}

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const sig = await signRs256(unsigned, sa.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  const j = (await r.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new Error("FCM auth failed");
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return j.access_token;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Page to open when the notification is tapped, e.g. /match/abc */
  url?: string;
}

/** Send to every phone of these users. Dead tokens are removed. Returns how many were sent. */
export async function pushToUsers(userIds: (string | null | undefined)[], msg: PushMessage): Promise<number> {
  const sa = account();
  const ids = [...new Set(userIds.filter((x): x is string => !!x))];
  if (!sa || !ids.length) return 0;
  const tokens = await prisma.pushToken.findMany({ where: { userId: { in: ids } }, select: { token: true } });
  return sendTokens(sa, tokens.map((t) => t.token), msg);
}

/** Everyone with the app (super admin announcements). */
export async function pushToAll(msg: PushMessage): Promise<number> {
  const sa = account();
  if (!sa) return 0;
  const tokens = await prisma.pushToken.findMany({ select: { token: true } });
  return sendTokens(sa, tokens.map((t) => t.token), msg);
}

async function sendTokens(sa: ServiceAccount, tokens: string[], msg: PushMessage): Promise<number> {
  if (!tokens.length) return 0;
  const auth = await accessToken(sa);
  const dead: string[] = [];
  let ok = 0;
  for (let i = 0; i < tokens.length; i += 50) {
    await Promise.all(
      tokens.slice(i, i + 50).map(async (token) => {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
          method: "POST",
          headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            message: {
              token,
              notification: { title: msg.title.slice(0, 120), body: msg.body.slice(0, 400) },
              data: { url: msg.url ?? "/" },
              android: { priority: "high", notification: { channel_id: "innings", color: "#006A4E" } },
            },
          }),
        }).catch(() => null);
        if (r?.ok) ok++;
        else if (r && (r.status === 404 || r.status === 400)) {
          const t = await r.text().catch(() => "");
          if (/UNREGISTERED|INVALID_ARGUMENT|registration-token/i.test(t)) dead.push(token);
        }
      }),
    );
  }
  if (dead.length) await prisma.pushToken.deleteMany({ where: { token: { in: dead } } }).catch(() => undefined);
  return ok;
}

/** Players (with an account) in both teams of a tournament fixture. */
export async function fixtureUserIds(fixtureId: string): Promise<string[]> {
  const m = await prisma.match.findUnique({ where: { id: fixtureId }, select: { homeTeamId: true, awayTeamId: true } });
  const teamIds = [m?.homeTeamId, m?.awayTeamId].filter((x): x is string => !!x);
  if (!teamIds.length) return [];
  const [rows, teams] = await Promise.all([
    prisma.teamSquadMember.findMany({ where: { teamId: { in: teamIds }, isActive: true, userId: { not: null } }, select: { userId: true } }),
    prisma.tournamentTeam.findMany({ where: { id: { in: teamIds } }, select: { captainId: true } }),
  ]);
  return [...rows.map((r) => r.userId!), ...teams.map((t) => t.captainId).filter((x): x is string => !!x)];
}

/** Players (with an account) + captain of one tournament team. */
export async function teamUserIds(teamId: string): Promise<string[]> {
  const [rows, t] = await Promise.all([
    prisma.teamSquadMember.findMany({ where: { teamId, isActive: true, userId: { not: null } }, select: { userId: true } }),
    prisma.tournamentTeam.findUnique({ where: { id: teamId }, select: { captainId: true } }),
  ]);
  return [...rows.map((r) => r.userId!), ...(t?.captainId ? [t.captainId] : [])];
}
