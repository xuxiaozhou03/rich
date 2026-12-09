import { prisma } from "../../data/prisma.js";
import { KlineRepository } from "../../data/repositories/kline.repository.js";
import type { PatternEvent, TrendState } from "../../patterns/index.js";
import {
  PatternRepository,
  TrendRepository,
} from "../../patterns/index.js";
import type { PatternOutcome } from "../../outcomes/index.js";
import { OutcomeRepository } from "../../outcomes/index.js";
import { ResearchConfigDefaults } from "../config/index.js";
import {
  calculateGroupResult,
  grouping,
  type ResearchGroupBucket,
} from "../calculators/group-stats.calculator.js";
import {
  filterCandidates,
  type ResearchCandidateData,
} from "../filters/sample.filter.js";
import { filterNonOverlapping } from "../filters/overlap.filter.js";
import { ResearchRepository } from "../repositories/research.repository.js";
import type {
  ResearchConfig,
  ResearchGroupResult,
  ResearchResult,
  ResearchRun,
} from "../types/index.js";

export class ResearchInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResearchInputError";
  }
}

export interface ResearchSourceData {
  events: PatternEvent[];
  outcomes: PatternOutcome[];
  trends: TrendState[];
  etfs: Array<{ code: string; category: string }>;
  tradingDatesByCode: Map<string, string[]>;
  maxDataDate: string | null;
}

const validateConfig = (config: ResearchConfig): void => {
  if (!config.name || config.name.trim() === "") {
    throw new ResearchInputError("研究名称不能为空");
  }
  if (config.patternIds.length === 0) {
    throw new ResearchInputError("patternIds 不能为空");
  }
  if (config.windows.length === 0) {
    throw new ResearchInputError("windows 不能为空");
  }
  if (new Set(config.windows).size !== config.windows.length) {
    throw new ResearchInputError("windows 不能重复");
  }
  if (
    config.windows.some(
      (window) =>
        !ResearchConfigDefaults.windows.includes(
          window as (typeof ResearchConfigDefaults.windows)[number],
        ),
    )
  ) {
    throw new ResearchInputError("包含不支持的观察窗口");
  }
  if (config.sampleMode !== "all" && config.sampleMode !== "non_overlapping") {
    throw new ResearchInputError("sampleMode 无效");
  }
  const validGroups = new Set([
    "pattern",
    "category",
    "direction",
    "phase",
  ]);
  if (config.groupBy.some((group) => !validGroups.has(group))) {
    throw new ResearchInputError("groupBy 包含不支持的维度");
  }
  if (
    config.startDate &&
    config.endDate &&
    config.startDate > config.endDate
  ) {
    throw new ResearchInputError("startDate 不能晚于 endDate");
  }
};

const tradingIndices = (
  tradingDatesByCode: Map<string, string[]>,
): Map<string, Map<string, number>> =>
  new Map(
    [...tradingDatesByCode.entries()].map(([code, dates]) => [
      code,
      new Map(dates.map((date, index) => [date, index])),
    ]),
  );

export class ResearchService {
  constructor(
    private readonly repository = new ResearchRepository(),
    private readonly patternRepository = new PatternRepository(),
    private readonly outcomeRepository = new OutcomeRepository(),
    private readonly trendRepository = new TrendRepository(),
    private readonly klineRepository = new KlineRepository(),
  ) {}

  async create(config: ResearchConfig): Promise<ResearchRun> {
    validateConfig(config);
    return this.repository.createRun(config);
  }

  async execute(researchRunId: string): Promise<ResearchGroupResult[]> {
    const run = await this.repository.findRun(researchRunId);
    if (!run) {
      throw new ResearchInputError("研究任务不存在");
    }
    await this.repository.markRunning(researchRunId);
    try {
      validateConfig(run.config);
      const source = await this.loadData();
      if (
        run.config.endDate &&
        source.maxDataDate &&
        run.config.endDate > source.maxDataDate
      ) {
        throw new ResearchInputError("endDate 晚于当前可用数据日期");
      }
      const groups = this.calculateGroups(run.config, source);
      await this.repository.completeRun(researchRunId, groups);
      return groups;
    } catch (error) {
      await this.repository.failRun(
        researchRunId,
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  }

  async findRun(id: string): Promise<ResearchRun | null> {
    return this.repository.findRun(id);
  }

  async findResults(id: string): Promise<ResearchResult[]> {
    return this.repository.findResults(id);
  }

  async listRuns(): Promise<ResearchRun[]> {
    return this.repository.listRuns();
  }

  calculateGroups(
    config: ResearchConfig,
    source: ResearchSourceData,
  ): ResearchGroupResult[] {
    validateConfig(config);
    const etfsByCode = new Map(source.etfs.map((etf) => [etf.code, etf]));
    const trendsByCode = new Map<string, TrendState[]>();
    for (const trend of source.trends) {
      const values = trendsByCode.get(trend.code);
      if (values) {
        values.push(trend);
      } else {
        trendsByCode.set(trend.code, [trend]);
      }
    }
    const candidates = filterCandidates({
      config,
      events: source.events,
      outcomes: source.outcomes,
      etfsByCode,
      trendsByCode,
      groupBy: config.groupBy,
    });
    const indices = tradingIndices(source.tradingDatesByCode);
    const results: ResearchGroupResult[] = [];

    for (const window of config.windows) {
      const buckets = new Map<
        string,
        ResearchGroupBucket & { complete: ResearchCandidateData[] }
      >();
      const completeCandidates = candidates
        .map((candidate) => ({
          candidate,
          metric: candidate.outcome?.metrics.find(
            (item) => item.window === window,
          ),
        }))
        .filter(
          (
            item,
          ): item is {
            candidate: ResearchCandidateData;
            metric: NonNullable<typeof item.metric>;
          } =>
            item.metric !== undefined &&
            item.metric.label !== "insufficient" &&
            item.metric.futureReturn !== null,
        )
        .map((item) => ({
          ...item.candidate,
          metric: item.metric,
        }));
      const retainedIds = new Set(
        (config.sampleMode === "non_overlapping"
          ? filterNonOverlapping(completeCandidates, indices)
          : completeCandidates
        ).map((candidate) => candidate.event.id),
      );
      for (const candidate of candidates) {
        const metric = candidate.outcome?.metrics.find(
          (item) => item.window === window,
        );
        const group = grouping(candidate, config.groupBy);
        const bucketId =
          `${candidate.event.patternId}:${window}:${group.key}:${group.value}`;
        const bucket = buckets.get(bucketId) ?? {
          key: group.key,
          value: group.value,
          eventCount: 0,
          samples: [],
          incompleteSampleCount: 0,
          window,
          patternId: candidate.event.patternId,
          complete: [],
        };
        bucket.eventCount += 1;
        if (
          !metric ||
          metric.label === "insufficient" ||
          metric.futureReturn === null
        ) {
          bucket.incompleteSampleCount += 1;
        } else if (retainedIds.has(candidate.event.id)) {
          bucket.complete.push(candidate);
        }
        buckets.set(bucketId, bucket);
      }

      for (const bucket of buckets.values()) {
        const complete = bucket.complete.map((candidate) => ({
          ...candidate,
          metric: candidate.outcome!.metrics.find(
            (item) => item.window === window,
          )!,
        }));
        bucket.samples = complete;
        results.push(calculateGroupResult(bucket));
      }
    }

    return results.sort(
      (left, right) =>
        left.patternId.localeCompare(right.patternId) ||
        left.window - right.window ||
        left.groupValue.localeCompare(right.groupValue),
    );
  }

  private async loadData(): Promise<ResearchSourceData> {
    const [events, outcomes, trends, etfs, klineDates] = await Promise.all([
      this.patternRepository.list(),
      this.outcomeRepository.findAll(),
      this.trendRepository.findAll(),
      prisma.etf.findMany({
        where: { inUniverse: true },
        select: { code: true, category: true },
      }),
      this.klineRepository.findTradingDatesByCodes(),
    ]);
    const tradingDatesByCode = new Map<string, string[]>();
    for (const row of klineDates) {
      const dates = tradingDatesByCode.get(row.code);
      if (dates) {
        dates.push(row.date);
      } else {
        tradingDatesByCode.set(row.code, [row.date]);
      }
    }
    return {
      events,
      outcomes,
      trends,
      etfs,
      tradingDatesByCode,
      maxDataDate:
        klineDates.reduce(
          (maximum, row) => (row.date > maximum ? row.date : maximum),
          "",
        ) || null,
    };
  }
}
