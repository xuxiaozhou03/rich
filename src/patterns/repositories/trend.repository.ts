import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "../../data/prisma.js";
import type { TrendState } from "../types/index.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

const toRecord = (state: TrendState) => ({
  code: state.code,
  date: state.date,
  direction: state.direction,
  phase: state.phase,
  values: JSON.stringify(state.values),
});

const fromRecord = (record: {
  code: string;
  date: string;
  direction: string;
  phase: string;
  values: string;
}): TrendState => ({
  code: record.code,
  date: record.date,
  period: "week",
  direction: record.direction as TrendState["direction"],
  phase: record.phase as TrendState["phase"],
  values: JSON.parse(record.values) as TrendState["values"],
});

export class TrendRepository {
  constructor(private readonly db: PrismaLike = defaultPrisma) {}

  async upsertMany(states: TrendState[]): Promise<void> {
    for (const state of states) {
      await this.db.trendState.upsert({
        where: {
          code_date: {
            code: state.code,
            date: state.date,
          },
        },
        create: toRecord(state),
        update: {
          direction: state.direction,
          phase: state.phase,
          values: JSON.stringify(state.values),
        },
      });
    }
  }

  async findByCode(code: string): Promise<TrendState[]> {
    const records = await this.db.trendState.findMany({
      where: { code },
      orderBy: { date: "asc" },
    });
    return records.map(fromRecord);
  }

  async findLatest(code: string): Promise<TrendState | null> {
    const record = await this.db.trendState.findFirst({
      where: { code },
      orderBy: { date: "desc" },
    });
    return record ? fromRecord(record) : null;
  }

  async findAll(): Promise<TrendState[]> {
    const records = await this.db.trendState.findMany({
      orderBy: [{ code: "asc" }, { date: "asc" }],
    });
    return records.map(fromRecord);
  }
}
