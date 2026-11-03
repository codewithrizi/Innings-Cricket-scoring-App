import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Accepts either our own DATABASE_URL or the variables synced by the
 * Supabase ↔ Vercel integration (POSTGRES_PRISMA_URL = pooled, pgbouncer-ready).
 */
export const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || "";
export const hasDatabase = Boolean(databaseUrl);

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl, max: 3 }), log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });
  }
  return globalForPrisma.prisma;
}

/**
 * Lazily-instantiated client: importing this module never opens a connection,
 * so static builds and pages that don't touch the DB work without DATABASE_URL.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
