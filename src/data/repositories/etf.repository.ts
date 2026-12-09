import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "../prisma.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

export class EtfRepository {
  constructor(private readonly db: PrismaLike = defaultPrisma) {}

  async findUniverse() {
    return this.db.etf.findMany({
      where: { inUniverse: true },
      orderBy: [{ scale: "desc" }, { code: "asc" }],
    });
  }

  async findUniverseByCode(code: string) {
    return this.db.etf.findFirst({
      where: { code, inUniverse: true },
    });
  }
}
