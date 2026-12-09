import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "../../data/prisma.js";
import type {
  OutcomeMetric,
  OutcomeOverlap,
  PatternOutcome,
} from "../types/index.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

const fromRecord = (record: {
  id: string;
  patternEventId: string;
  code: string;
  patternId: string;
  triggerDate: Date;
  basePrice: number;
  overlap: Prisma.JsonValue;
  metrics: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
}): PatternOutcome => ({
  id: record.id,
  patternEventId: record.patternEventId,
  code: record.code,
  patternId: record.patternId,
  triggerDate: record.triggerDate.toISOString().slice(0, 10),
  basePrice: record.basePrice,
  overlap: record.overlap as unknown as OutcomeOverlap,
  metrics: record.metrics as unknown as OutcomeMetric[],
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
});

export class OutcomeRepository {
  constructor(private readonly db: PrismaLike = defaultPrisma) {}

  async upsert(outcome: PatternOutcome): Promise<PatternOutcome> {
    const record = await this.db.patternOutcome.upsert({
      where: { patternEventId: outcome.patternEventId },
      create: {
        id: outcome.id,
        patternEventId: outcome.patternEventId,
        code: outcome.code,
        patternId: outcome.patternId,
        triggerDate: new Date(`${outcome.triggerDate}T00:00:00.000Z`),
        basePrice: outcome.basePrice,
        overlap: outcome.overlap as unknown as Prisma.InputJsonValue,
        metrics: outcome.metrics as unknown as Prisma.InputJsonValue,
        createdAt: new Date(outcome.createdAt),
        updatedAt: new Date(outcome.updatedAt),
      },
      update: {
        code: outcome.code,
        patternId: outcome.patternId,
        triggerDate: new Date(`${outcome.triggerDate}T00:00:00.000Z`),
        basePrice: outcome.basePrice,
        overlap: outcome.overlap as unknown as Prisma.InputJsonValue,
        metrics: outcome.metrics as unknown as Prisma.InputJsonValue,
      },
    });
    return fromRecord(record);
  }

  async findByEventId(
    patternEventId: string,
  ): Promise<PatternOutcome | null> {
    const record = await this.db.patternOutcome.findUnique({
      where: { patternEventId },
    });
    return record ? fromRecord(record) : null;
  }

  async findByCode(code: string): Promise<PatternOutcome[]> {
    const records = await this.db.patternOutcome.findMany({
      where: { code },
      orderBy: { triggerDate: "desc" },
    });
    return records.map(fromRecord);
  }

  async findByPattern(patternId: string): Promise<PatternOutcome[]> {
    const records = await this.db.patternOutcome.findMany({
      where: { patternId },
      orderBy: { triggerDate: "desc" },
    });
    return records.map(fromRecord);
  }

  async findAll(): Promise<PatternOutcome[]> {
    const records = await this.db.patternOutcome.findMany({
      orderBy: { triggerDate: "asc" },
    });
    return records.map(fromRecord);
  }
}
