import { PrismaClient } from "./generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizedConnectionString(connectionString: string) {
  const url = new URL(connectionString);

  // pg 8 currently treats sslmode=require as certificate verification, but pg
  // 9 will change that behavior. Make the existing secure behavior explicit.
  if (
    url.searchParams.get("sslmode") === "require" &&
    !url.searchParams.has("uselibpqcompat")
  ) {
    url.searchParams.set("sslmode", "verify-full");
  }

  return url.toString();
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: normalizedConnectionString(connectionString),
      // Prisma 7 delegates pooling to pg. This conservative default prevents
      // server instances from exhausting a small PostgreSQL connection limit.
      max: positiveInteger(process.env.DATABASE_POOL_MAX, 3),
      connectionTimeoutMillis: positiveInteger(
        process.env.DATABASE_CONNECTION_TIMEOUT_MS,
        10_000
      ),
      idleTimeoutMillis: positiveInteger(
        process.env.DATABASE_IDLE_TIMEOUT_MS,
        10_000
      ),
    }),
  });
}

// Module caching normally handles production; globalThis additionally protects
// development hot reloads from creating another client and another pg pool.
export const prisma = globalForPrisma.prisma ?? createPrismaClient();
globalForPrisma.prisma = prisma;
