import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * The demo database sits behind a transaction pooler. Prisma's default
 * connection_limit of 1 makes concurrent queries on one instance queue behind a
 * single connection, and a heavy page then dies with P2024 once it has waited
 * 10s. Give the instance a small pool and a longer wait; the pooler still caps
 * the real server-side connections.
 */
function pooledUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  try {
    const u = new URL(raw);
    u.searchParams.set("connection_limit", "5");
    u.searchParams.set("pool_timeout", "20");
    return u.toString();
  } catch {
    return raw;
  }
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: pooledUrl(process.env.DATABASE_URL),
    log: process.env.NODE_ENV === "development" ? ["error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
