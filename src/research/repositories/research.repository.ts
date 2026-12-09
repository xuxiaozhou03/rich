import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "../../data/prisma.js";
import type {
  ResearchConfig,
  ResearchExperiment,
  ResearchExperimentConfig,
  ResearchExperimentResult,
  ResearchGroupResult,
  ResearchResult,
  ResearchRun,
  ResearchStatus,
} from "../types/index.js";

type PrismaLike = PrismaClient | Prisma.TransactionClient;

const runFromRecord = (record: {
  id: string;
  name: string;
  config: Prisma.JsonValue;
  status: string;
  startedAt: Date | null;
  completedAt: Date | null;
  error: string | null;
  createdAt: Date;
}): ResearchRun => ({
  id: record.id,
  name: record.name,
  config: record.config as unknown as ResearchConfig,
  status: record.status as ResearchStatus,
  startedAt: record.startedAt?.toISOString() ?? null,
  completedAt: record.completedAt?.toISOString() ?? null,
  error: record.error,
  createdAt: record.createdAt.toISOString(),
});

const experimentFromRecord = (record: {
  id: string;
  name: string;
  patternId: string;
  config: Prisma.JsonValue;
  status: string;
  result: Prisma.JsonValue | null;
  createdAt: Date;
  completedAt: Date | null;
  error: string | null;
}): ResearchExperiment => ({
  id: record.id,
  name: record.name,
  patternId: record.patternId,
  config: record.config as unknown as ResearchExperimentConfig,
  status: record.status as ResearchStatus,
  result: record.result as unknown as ResearchExperimentResult | null,
  createdAt: record.createdAt.toISOString(),
  completedAt: record.completedAt?.toISOString() ?? null,
  error: record.error,
});

export class ResearchRepository {
  constructor(private readonly db: PrismaLike = defaultPrisma) {}

  async createRun(config: ResearchConfig): Promise<ResearchRun> {
    const record = await this.db.researchRun.create({
      data: {
        name: config.name,
        config: config as unknown as Prisma.InputJsonValue,
        status: "pending",
      },
    });
    return runFromRecord(record);
  }

  async findRun(id: string): Promise<ResearchRun | null> {
    const record = await this.db.researchRun.findUnique({ where: { id } });
    return record ? runFromRecord(record) : null;
  }

  async listRuns(): Promise<ResearchRun[]> {
    const records = await this.db.researchRun.findMany({
      orderBy: { createdAt: "desc" },
    });
    return records.map(runFromRecord);
  }

  async markRunning(id: string): Promise<void> {
    await this.db.researchRun.update({
      where: { id },
      data: {
        status: "running",
        startedAt: new Date(),
        completedAt: null,
        error: null,
      },
    });
  }

  async completeRun(
    id: string,
    results: ResearchGroupResult[],
  ): Promise<ResearchResult[]> {
    await this.db.researchResult.deleteMany({ where: { researchRunId: id } });
    if (results.length > 0) {
      await this.db.researchResult.createMany({
        data: results.map((result) => ({
          researchRunId: id,
          groupKey: result.groupKey,
          groupValue: result.groupValue,
          patternId: result.patternId,
          window: result.window,
          result: result as unknown as Prisma.InputJsonValue,
        })),
      });
    }
    await this.db.researchRun.update({
      where: { id },
      data: {
        status: "completed",
        completedAt: new Date(),
        error: null,
      },
    });
    return this.findResults(id);
  }

  async failRun(id: string, error: string): Promise<void> {
    await this.db.researchRun.update({
      where: { id },
      data: {
        status: "failed",
        completedAt: new Date(),
        error,
      },
    });
  }

  async findResults(id: string): Promise<ResearchResult[]> {
    const records = await this.db.researchResult.findMany({
      where: { researchRunId: id },
      orderBy: [
        { patternId: "asc" },
        { window: "asc" },
        { groupKey: "asc" },
        { groupValue: "asc" },
      ],
    });
    return records.map((record) => ({
      ...(record.result as unknown as ResearchGroupResult),
      id: record.id,
      researchRunId: record.researchRunId,
      createdAt: record.createdAt.toISOString(),
    }));
  }

  async findResult(id: string): Promise<ResearchResult | null> {
    const record = await this.db.researchResult.findUnique({ where: { id } });
    return record
      ? {
          ...(record.result as unknown as ResearchGroupResult),
          id: record.id,
          researchRunId: record.researchRunId,
          createdAt: record.createdAt.toISOString(),
        }
      : null;
  }

  async createExperiment(
    config: ResearchExperimentConfig,
  ): Promise<ResearchExperiment> {
    const record = await this.db.researchExperiment.create({
      data: {
        name: config.name,
        patternId: config.patternId,
        config: config as unknown as Prisma.InputJsonValue,
        status: "pending",
      },
    });
    return experimentFromRecord(record);
  }

  async findExperiment(id: string): Promise<ResearchExperiment | null> {
    const record = await this.db.researchExperiment.findUnique({
      where: { id },
    });
    return record ? experimentFromRecord(record) : null;
  }

  async listExperiments(): Promise<ResearchExperiment[]> {
    const records = await this.db.researchExperiment.findMany({
      orderBy: { createdAt: "desc" },
    });
    return records.map(experimentFromRecord);
  }

  async markExperimentRunning(id: string): Promise<void> {
    await this.db.researchExperiment.update({
      where: { id },
      data: {
        status: "running",
        completedAt: null,
        error: null,
        result: Prisma.DbNull,
      },
    });
  }

  async completeExperiment(
    id: string,
    result: ResearchExperimentResult,
  ): Promise<void> {
    await this.db.researchExperiment.update({
      where: { id },
      data: {
        status: "completed",
        result: result as unknown as Prisma.InputJsonValue,
        completedAt: new Date(),
        error: null,
      },
    });
  }

  async failExperiment(id: string, error: string): Promise<void> {
    await this.db.researchExperiment.update({
      where: { id },
      data: {
        status: "failed",
        completedAt: new Date(),
        error,
      },
    });
  }
}
