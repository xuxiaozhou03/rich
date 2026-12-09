import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "../../data/prisma.js";
import type { TrendState } from "../types/index.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

const toRecord = (state: TrendState) => ({
  code: state.code,
  date: state.date,
  period: state.period,
  direction: state.direction,
  phase: state.phase,
  values: JSON.stringify(state.values),
});

const fromRecord = (record: {
  code: string;
  date: string;
  period: string;
  direction: string;
  phase: string;
  values: string;
}): TrendState => ({
  code: record.code,
  date: record.date,
  period: record.period as TrendState["period"],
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
          code_date_period: {
            code: state.code,
            date: state.date,
            period: state.period,
          },
        },
        create: toRecord(state),
        update: {
          period: state.period,
          direction: state.direction,
          phase: state.phase,
          values: JSON.stringify(state.values),
        },
      });
    }
  }

  async replaceForCode(code: string, states: TrendState[]): Promise<void> {
    const write = async (db: PrismaLike) => {
      await db.trendState.deleteMany({ where: { code } });
      for (let offset = 0; offset < states.length; offset += 250) {
        await db.trendState.createMany({
          data: states.slice(offset, offset + 250).map(toRecord),
        });
      }
    };
    if ("$transaction" in this.db) {
      await this.db.$transaction((tx) => write(tx));
      return;
    }
    await write(this.db);
  }

  async findByCode(code: string, period?: string): Promise<TrendState[]> {
    const records = await this.db.trendState.findMany({
      where: { code, ...(period ? { period } : {}) },
      orderBy: { date: "asc" },
    });
    return records.map(fromRecord);
  }

  async findLatest(
    code: string,
    period = "week",
  ): Promise<TrendState | null> {
    const record = await this.db.trendState.findFirst({
      where: { code, period },
      orderBy: { date: "desc" },
    });
    return record ? fromRecord(record) : null;
  }

  async findAll(period = "week"): Promise<TrendState[]> {
    const records = await this.db.trendState.findMany({
      where: { period },
      orderBy: [{ code: "asc" }, { date: "asc" }],
    });
    return records.map(fromRecord);
  }
}
