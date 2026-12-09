import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "../../data/prisma.js";
import type { PatternEvent } from "../types/index.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

const toRecord = (event: PatternEvent) => ({
  id: event.id,
  code: event.code,
  patternId: event.patternId,
  period: event.period,
  triggerDate: event.triggerDate,
  status: event.status,
  values: JSON.stringify(event.values),
  conditions: JSON.stringify(event.conditions),
  createdAt: new Date(event.createdAt),
});

const fromRecord = (record: {
  id: string;
  code: string;
  patternId: string;
  period: string;
  triggerDate: string;
  status: string;
  values: string;
  conditions: string;
  createdAt: Date;
}): PatternEvent => ({
  id: record.id,
  code: record.code,
  patternId: record.patternId as PatternEvent["patternId"],
  period: record.period as PatternEvent["period"],
  triggerDate: record.triggerDate,
  status: record.status as PatternEvent["status"],
  values: JSON.parse(record.values) as PatternEvent["values"],
  conditions: JSON.parse(record.conditions) as PatternEvent["conditions"],
  createdAt: record.createdAt.toISOString(),
});

export class PatternRepository {
  constructor(private readonly db: PrismaLike = defaultPrisma) {}

  async upsertMany(events: PatternEvent[]): Promise<void> {
    for (const event of events) {
      await this.db.patternEvent.upsert({
        where: {
          code_patternId_period_triggerDate: {
            code: event.code,
            patternId: event.patternId,
            period: event.period,
            triggerDate: event.triggerDate,
          },
        },
        create: toRecord(event),
        update: {
          status: event.status,
        },
      });
    }
  }

  async list(params: {
    code?: string;
    activeOnly?: boolean;
  } = {}): Promise<PatternEvent[]> {
    const records = await this.db.patternEvent.findMany({
      where: {
        ...(params.code ? { code: params.code } : {}),
        ...(params.activeOnly ? { status: "active" } : {}),
      },
      orderBy: [{ triggerDate: "desc" }, { patternId: "asc" }],
    });
    return records.map(fromRecord);
  }

  async expire(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.db.patternEvent.updateMany({
      where: { id: { in: ids } },
      data: { status: "expired" },
    });
  }

  async findById(id: string): Promise<PatternEvent | null> {
    const record = await this.db.patternEvent.findUnique({ where: { id } });
    return record ? fromRecord(record) : null;
  }
}
