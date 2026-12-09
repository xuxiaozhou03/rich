import type { Prisma, PrismaClient } from "@prisma/client";
import type { DataIssueInput } from "../types/index.js";
import { prisma as defaultPrisma } from "../prisma.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

export class DataIssueRepository {
  constructor(private readonly db: PrismaLike = defaultPrisma) {}

  async createMany(syncRunId: string, issues: DataIssueInput[]) {
    if (issues.length === 0) {
      return { count: 0 };
    }
    return this.db.dataIssue.createMany({
      data: issues.map((item) => ({
        syncRunId,
        code: item.code,
        date: item.date,
        type: item.type,
        severity: item.severity,
        message: item.message,
        details: item.details ?? null,
      })),
    });
  }

  async list(filters: {
    code?: string;
    type?: string;
    syncRunId?: string;
  }) {
    return this.db.dataIssue.findMany({
      where: {
        ...(filters.code ? { code: filters.code } : {}),
        ...(filters.type ? { type: filters.type } : {}),
        ...(filters.syncRunId ? { syncRunId: filters.syncRunId } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  }
}
