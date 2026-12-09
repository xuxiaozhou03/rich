import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "../prisma.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

export class DataSyncRunRepository {
  constructor(private readonly db: PrismaLike = defaultPrisma) {}

  async start(startedAt: Date) {
    return this.db.dataSyncRun.create({
      data: {
        type: "FULL_SYNC",
        status: "RUNNING",
        startedAt,
      },
    });
  }

  async finish(
    id: string,
    result: {
      status: "SUCCESS" | "FAILED";
      totalCount: number;
      successCount: number;
      failureCount: number;
      message?: string | null;
      finishedAt: Date;
    },
  ) {
    return this.db.dataSyncRun.update({
      where: { id },
      data: result,
    });
  }

  async list() {
    return this.db.dataSyncRun.findMany({
      orderBy: { startedAt: "desc" },
    });
  }

  async findById(id: string) {
    return this.db.dataSyncRun.findUnique({
      where: { id },
      include: {
        issues: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  }
}
