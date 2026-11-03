import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma, hasDatabase } from "@/lib/prisma";
import { normalizePhone } from "@/lib/tokens";

const credentialsSchema = z.object({
  phone: z.string().min(7).max(20),
  password: z.string().min(6).max(128),
});

export const authSecret = process.env.AUTH_SECRET || process.env.SUPABASE_JWT_SECRET;
export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

const providers: NextAuthConfig["providers"] = [
  Credentials({
    id: "phone",
    name: "Phone & Password",
    credentials: { phone: { label: "Phone", type: "tel" }, password: { label: "Password", type: "password" } },
    async authorize(raw) {
      if (!hasDatabase) return null;
      const parsed = credentialsSchema.safeParse(raw);
      if (!parsed.success) return null;
      const phone = normalizePhone(parsed.data.phone);
      if (!phone) return null;
      const user = await prisma.user.findUnique({ where: { phone } });
      if (!user?.passwordHash) return null;
      const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!ok) return null;
      return { id: user.id, name: user.name, email: user.email, image: user.image };
    },
  }),
];
/** First and last name only: no nickname, no "(handle)", never the word "undefined". */
export function cleanPersonName(given?: string | null, family?: string | null, full?: string | null): string {
  const tidy = (v?: string | null) => (v ?? "").replace(/\(.*?\)|\[.*?\]|"[^"]*"/g, " ").replace(/\b(undefined|null)\b/gi, " ").replace(/\s+/g, " ").trim();
  const name = [tidy(given), tidy(family)].filter(Boolean).join(" ");
  return name || tidy(full) || "Player";
}

if (googleEnabled)
  providers.unshift(
    Google({
      allowDangerousEmailAccountLinking: true,
      profile(p) {
        return { id: p.sub, name: cleanPersonName(p.given_name, p.family_name, p.name), email: p.email, image: p.picture };
      },
    }),
  );

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: hasDatabase ? PrismaAdapter(prisma) : undefined,
  // Credentials provider requires JWT sessions.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 60 },
  // Falls back to the server-only JWT secret synced by the Supabase ↔ Vercel integration.
  secret: authSecret,
  trustHost: true,
  pages: { signIn: "/login" },
  providers,
  events: {
    // Google sign-ups get their public Player ID straight away.
    async createUser({ user }) {
      if (user.id && hasDatabase) {
        const { ensurePlayerCode } = await import("@/lib/profile");
        await ensurePlayerCode(user.id).catch(() => undefined);
      }
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.uid = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.uid && session.user) session.user.id = token.uid as string;
      return session;
    },
  },
});

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}
