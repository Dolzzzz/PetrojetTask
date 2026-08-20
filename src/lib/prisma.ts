import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

// Prisma 7 connects through a driver adapter rather than a bundled engine, so
// the pg pool is what actually talks to Postgres.
const createPrismaClient = () => {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and point it at your local Postgres.",
    );
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
};

// Next.js hot-reloads server modules in dev, which would otherwise leak a new
// connection pool on every save.
const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createPrismaClient>;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
