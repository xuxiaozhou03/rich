import type { FeatureKline } from "../../features/index.js";
import { featureService } from "../../features/index.js";
import { indicatorService } from "../../indicators/index.js";
import {
  klineAggregationService,
  type AggregationKline,
} from "../../data/services/kline-aggregation.service.js";
import { PatternRepository } from "../repositories/pattern.repository.js";
import { TrendRepository } from "../repositories/trend.repository.js";
import type {
  PatternEvent,
  TrendState,
} from "../types/index.js";
import { PatternService } from "./pattern.service.js";
import { TrendService } from "./trend.service.js";

export interface AnalyzePatternParams {
  code: string;
  dailyKlines: FeatureKline[];
  asOfDate?: string;
}

export interface PatternAnalysisResult {
  code: string;
  asOfDate: string;
  trendStates: TrendState[];
  patternEvents: PatternEvent[];
}

const asFeatureKline = (kline: AggregationKline): FeatureKline => ({
  date: kline.date,
  open: kline.open,
  high: kline.high,
  low: kline.low,
  close: kline.close,
  volume: kline.volume,
  amount: kline.amount,
});

export class PatternAnalysisService {
  private readonly trendService = new TrendService();
  private readonly patternService = new PatternService();

  constructor(
    private readonly trendRepository = new TrendRepository(),
    private readonly patternRepository = new PatternRepository(),
  ) {}

  async analyze(params: AnalyzePatternParams): Promise<PatternAnalysisResult> {
    const dailyKlines = params.asOfDate
      ? params.dailyKlines.filter((kline) => kline.date <= params.asOfDate!)
      : params.dailyKlines;
    if (dailyKlines.length === 0) {
      throw new Error(`${params.code} 没有可分析的日 K`);
    }

    const asOfDate = params.asOfDate ?? dailyKlines.at(-1)!.date;
    const weeklyKlines = klineAggregationService
      .aggregate(dailyKlines, "week", asOfDate)
      .map(asFeatureKline);
    const monthlyKlines = klineAggregationService
      .aggregate(dailyKlines, "month", asOfDate)
      .map(asFeatureKline);

    const weeklyIndicators = indicatorService.calculate({
      klines: weeklyKlines,
      period: "week",
    });
    const monthlyIndicators = indicatorService.calculate({
      klines: monthlyKlines,
      period: "month",
    });
    const dailyIndicators = indicatorService.calculate({
      klines: dailyKlines,
      period: "day",
    });

    const weeklyFeatures = featureService.calculate({
      code: params.code,
      period: "week",
      klines: weeklyKlines,
      indicators: weeklyIndicators,
    });
    const monthlyFeatures = featureService.calculate({
      code: params.code,
      period: "month",
      klines: monthlyKlines,
      indicators: monthlyIndicators,
    });
    const dailyFeatures = featureService.calculate({
      code: params.code,
      period: "day",
      klines: dailyKlines,
      indicators: dailyIndicators,
    });

    const trendStates = this.trendService.identify({
      code: params.code,
      klines: weeklyKlines,
      indicators: weeklyIndicators,
      features: weeklyFeatures,
    });
    const dailyTrendStates = this.trendService.identifyForPeriod(
      {
        code: params.code,
        klines: dailyKlines,
        indicators: dailyIndicators,
        features: dailyFeatures,
      },
      "day",
    );
    const monthlyTrendStates = this.trendService.identifyForPeriod(
      {
        code: params.code,
        klines: monthlyKlines,
        indicators: monthlyIndicators,
        features: monthlyFeatures,
      },
      "month",
    );
    const patternEvents = this.patternService.identify({
      code: params.code,
      dailyKlines,
      weeklyKlines,
      monthlyKlines,
      dailyIndicators,
      weeklyIndicators,
      monthlyIndicators,
      dailyFeatures,
      weeklyFeatures,
      monthlyFeatures,
      trendStates,
    });

    const existingActive = await this.patternRepository.list({
      code: params.code,
      activeOnly: true,
    });
    const currentActiveKeys = new Set(
      patternEvents
        .filter((event) => event.status === "active")
        .map((event) => `${event.patternId}:${event.period}`),
    );
    const eventsToPersist = patternEvents.filter((event) => {
      if (event.status !== "active") {
        return true;
      }
      const key = `${event.patternId}:${event.period}`;
      return !existingActive.some(
        (existing) =>
          `${existing.patternId}:${existing.period}` === key,
      );
    });

    await this.trendRepository.replaceForCode(params.code, [
      ...trendStates,
      ...dailyTrendStates,
      ...monthlyTrendStates,
    ]);
    await this.patternRepository.upsertMany(eventsToPersist);
    await this.patternRepository.expire(
      existingActive
        .filter(
          (event) =>
            !currentActiveKeys.has(`${event.patternId}:${event.period}`),
        )
        .map((event) => event.id),
    );

    return {
      code: params.code,
      asOfDate,
      trendStates,
      patternEvents,
    };
  }
}
