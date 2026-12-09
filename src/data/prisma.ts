import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  etfTrendPrisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.etfTrendPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.etfTrendPrisma = prisma;
}
