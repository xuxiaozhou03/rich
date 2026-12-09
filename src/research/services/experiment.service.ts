import { prisma } from "../../data/prisma.js";
import {
  klineAggregationService,
  type AggregationKline,
} from "../../data/services/kline-aggregation.service.js";
import {
  featureService,
  type FeatureKline,
} from "../../features/index.js";
import { indicatorService } from "../../indicators/index.js";
import {
  PatternConfig,
  PatternService,
  TrendService,
  type PatternConfigType,
  type PatternEvent,
  type TrendState,
} from "../../patterns/index.js";
import {
  OutcomeService,
  type PatternOutcome,
} from "../../outcomes/index.js";
import { applyPatternOverrides } from "../config/pattern-overrides.js";
import { ResearchRepository } from "../repositories/research.repository.js";
import type {
  CreateExperimentParams,
  ResearchConfig,
  ResearchExperiment,
  ResearchExperimentResult,
} from "../types/index.js";
import { ResearchInputError, ResearchService } from "./research.service.js";

const asFeatureKline = (kline: AggregationKline): FeatureKline => ({
  date: kline.date,
  open: kline.open,
  high: kline.high,
  low: kline.low,
  close: kline.close,
  volume: kline.volume,
  amount: kline.amount,
});

const validate = (params: CreateExperimentParams): void => {
  if (!params.name || params.name.trim() === "") {
    throw new ResearchInputError("实验名称不能为空");
  }
  if (!params.patternId) {
    throw new ResearchInputError("patternId 不能为空");
  }
  if (params.windows.length === 0) {
    throw new ResearchInputError("windows 不能为空");
  }
  if (params.parameterSets.length === 0) {
    throw new ResearchInputError("parameterSets 不能为空");
  }
};

export class ResearchExperimentService {
  private readonly outcomeService = new OutcomeService();
  private readonly researchService = new ResearchService();

  constructor(
    private readonly repository = new ResearchRepository(),
  ) {}

  async create(
    params: CreateExperimentParams,
  ): Promise<ResearchExperiment> {
    validate(params);
    return this.repository.createExperiment(params);
  }

  async execute(
    experimentId: string,
  ): Promise<ResearchExperimentResult> {
    const experiment = await this.repository.findExperiment(experimentId);
    if (!experiment) {
      throw new ResearchInputError("参数实验不存在");
    }
    await this.repository.markExperimentRunning(experimentId);
    try {
      const result = await this.executeConfig(experiment);
      await this.repository.completeExperiment(experimentId, result);
      return result;
    } catch (error) {
      await this.repository.failExperiment(
        experimentId,
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  }

  private async executeConfig(
    experiment: ResearchExperiment,
  ): Promise<ResearchExperimentResult> {
    const config = experiment.config;
    const etfs = await prisma.etf.findMany({
      where: {
        inUniverse: true,
        ...(config.etfCodes ? { code: { in: config.etfCodes } } : {}),
        ...(config.categories
          ? { category: { in: config.categories } }
          : {}),
      },
      orderBy: [{ scale: "desc" }, { code: "asc" }],
      select: { code: true, category: true },
    });
    const dailyRows = await prisma.kline.findMany({
      where: { code: { in: etfs.map((etf) => etf.code) } },
      orderBy: [{ code: "asc" }, { date: "asc" }],
      select: {
        code: true,
        date: true,
        open: true,
        high: true,
        low: true,
        close: true,
        volume: true,
        amount: true,
      },
    });
    const dailyByCode = new Map<string, FeatureKline[]>();
    const tradingDatesByCode = new Map<string, string[]>();
    for (const row of dailyRows) {
      const kline: FeatureKline = {
        date: row.date,
        open: row.open,
        high: row.high,
        low: row.low,
        close: row.close,
        volume: row.volume,
        amount: row.amount,
      };
      const rows = dailyByCode.get(row.code);
      if (rows) {
        rows.push(kline);
      } else {
        dailyByCode.set(row.code, [kline]);
      }
      const dates = tradingDatesByCode.get(row.code);
      if (dates) {
        dates.push(row.date);
      } else {
        tradingDatesByCode.set(row.code, [row.date]);
      }
    }
    const maxDataDate =
      dailyRows.reduce(
        (maximum, row) => (row.date > maximum ? row.date : maximum),
        "",
      ) || null;

    const parameterResults: ResearchExperimentResult["parameterResults"] = [];
    for (const parameterSet of config.parameterSets) {
      const patternConfig = applyPatternOverrides(
        config.patternId,
        parameterSet,
      );
      const identified = this.identifyWithConfig(
        config.patternId,
        dailyByCode,
        patternConfig,
      );
      const researchConfig: ResearchConfig = {
        name: `${config.name}-${JSON.stringify(parameterSet)}`,
        patternIds: [config.patternId],
        etfCodes: config.etfCodes,
        categories: config.categories,
        startDate: config.startDate,
        endDate: config.endDate,
        windows: config.windows,
        sampleMode: config.sampleMode,
        groupBy: ["pattern"],
      };
      const groups = this.researchService.calculateGroups(researchConfig, {
        events: identified.events,
        outcomes: identified.outcomes,
        trends: identified.trends,
        etfs,
        tradingDatesByCode,
        maxDataDate,
      });
      parameterResults.push({ parameterSet, groups });
    }

    return {
      experimentId: experiment.id,
      patternId: config.patternId,
      parameterResults,
    };
  }

  private identifyWithConfig(
    patternId: string,
    dailyByCode: Map<string, FeatureKline[]>,
    config: PatternConfigType,
  ): {
    events: PatternEvent[];
    outcomes: PatternOutcome[];
    trends: TrendState[];
  } {
    const trendService = new TrendService({ config });
    const patternService = new PatternService({ config });
    const events: PatternEvent[] = [];
    const outcomes: PatternOutcome[] = [];
    const trends: TrendState[] = [];

    for (const [code, dailyKlines] of dailyByCode.entries()) {
      const weekly = klineAggregationService
        .aggregate(dailyKlines, "week")
        .map(asFeatureKline);
      const monthly = klineAggregationService
        .aggregate(dailyKlines, "month")
        .map(asFeatureKline);
      const dailyIndicators = indicatorService.calculate({
        klines: dailyKlines,
        period: "day",
      });
      const weeklyIndicators = indicatorService.calculate({
        klines: weekly,
        period: "week",
      });
      const monthlyIndicators = indicatorService.calculate({
        klines: monthly,
        period: "month",
      });
      const dailyFeatures = featureService.calculate({
        code,
        period: "day",
        klines: dailyKlines,
        indicators: dailyIndicators,
      });
      const weeklyFeatures = featureService.calculate({
        code,
        period: "week",
        klines: weekly,
        indicators: weeklyIndicators,
      });
      const monthlyFeatures = featureService.calculate({
        code,
        period: "month",
        klines: monthly,
        indicators: monthlyIndicators,
      });
      const codeTrends = trendService.identify({
        code,
        klines: weekly,
        indicators: weeklyIndicators,
        features: weeklyFeatures,
      });
      const codeEvents = patternService
        .identify({
          code,
          dailyKlines,
          weeklyKlines: weekly,
          monthlyKlines: monthly,
          dailyIndicators,
          weeklyIndicators,
          monthlyIndicators,
          dailyFeatures,
          weeklyFeatures,
          monthlyFeatures,
          trendStates: codeTrends,
        })
        .filter((event) => event.patternId === patternId);

      events.push(...codeEvents);
      trends.push(...codeTrends);
      let previous: PatternEvent | undefined;
      for (const event of codeEvents.sort((left, right) =>
        left.triggerDate.localeCompare(right.triggerDate),
      )) {
        outcomes.push(
          this.outcomeService.calculate({
            patternEvent: event,
            dailyKlines,
            previousSamePatternEvent: previous,
          }),
        );
        previous = event;
      }
    }
    return { events, outcomes, trends };
  }
}
