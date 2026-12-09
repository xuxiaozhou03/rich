import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "../prisma.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

export class KlineRepository {
  constructor(private readonly db: PrismaLike = defaultPrisma) {}

  async findByCode(code: string, startDate?: string, endDate?: string) {
    return this.db.kline.findMany({
      where: {
        code,
        ...(startDate || endDate
          ? {
              date: {
                ...(startDate ? { gte: startDate } : {}),
                ...(endDate ? { lte: endDate } : {}),
              },
            }
          : {}),
      },
      orderBy: { date: "asc" },
    });
  }
}
