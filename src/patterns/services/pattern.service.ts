import { createHash } from "node:crypto";
import type {
  IdentifyPatternParams,
  PatternEvent,
  PatternId,
  PatternMatch,
  PatternServiceContract,
} from "../types/index.js";
import {
  PatternInputError,
  validateAlignedSeries,
} from "./alignment.js";
import { TrendService } from "./trend.service.js";
import { detectMaConvergenceBreakout } from "../detectors/ma-convergence-breakout.js";
import { detectRangeVolumeBreakout } from "../detectors/range-volume-breakout.js";
import { detectBullishLowVolumePullback } from "../detectors/bullish-low-volume-pullback.js";
import { detectPullbackTrendRecovery } from "../detectors/pullback-trend-recovery.js";
import { detectVolatilityContractionExpansion } from "../detectors/volatility-contraction-expansion.js";
import { detectMultiPeriodBullishAlignment } from "../detectors/multi-period-bullish-alignment.js";
import {
  PatternConfig,
  type PatternConfigType,
  type PatternServiceOptions,
} from "../config/index.js";

interface ActiveEvent {
  event: PatternEvent;
  failures: number;
}

const eventId = (
  code: string,
  patternId: PatternId,
  period: string,
  triggerDate: string,
): string =>
  createHash("sha256")
    .update(`${code}:${patternId}:${period}:${triggerDate}`)
    .digest("hex")
    .slice(0, 24);

const createEvent = (
  code: string,
  match: PatternMatch,
  createdAt: string,
): PatternEvent => ({
  id: eventId(code, match.patternId, match.period, match.triggerDate),
  code,
  patternId: match.patternId,
  period: match.period,
  triggerDate: match.triggerDate,
  status: "active",
  values: structuredClone(match.values),
  conditions: structuredClone(match.conditions),
  createdAt,
});

export const collectPatternEvents = (
  code: string,
  matches: PatternMatch[],
  createdAt: string,
  config: PatternConfigType = PatternConfig,
): PatternEvent[] => {
  const events: PatternEvent[] = [];
  let active: ActiveEvent | null = null;

  for (const match of matches) {
    if (active) {
      if (match.matched) {
        active.failures = 0;
        continue;
      }

      active.failures += 1;
      const threshold =
        match.expiryRule === "daily"
          ? config.patterns.eventExpiry.dailyFailures
          : match.expiryRule === "weekly"
            ? config.patterns.eventExpiry.weeklyFailures
            : 1;
      if (active.failures >= threshold) {
        active.event.status = "expired";
        active = null;
      }
    }

    if (match.matched) {
      const event = createEvent(code, match, createdAt);
      events.push(event);
      active = { event, failures: 0 };
    }
  }

  return events;
};

const validateTrendStates = (
  trendStates: IdentifyPatternParams["trendStates"],
): void => {
  let previousDate: string | null = null;
  for (const state of trendStates) {
    if (previousDate !== null && state.date <= previousDate) {
      throw new PatternInputError("趋势状态日期必须严格升序且不能重复");
    }
    previousDate = state.date;
  }
};

export class PatternService implements PatternServiceContract {
  private readonly config: PatternConfigType;
  private readonly now: () => Date;
  private readonly trendService: TrendService;

  constructor(
    options: PatternServiceOptions = {
      config: PatternConfig,
      now: () => new Date(),
    },
  ) {
    this.config = options.config;
    this.now = options.now ?? (() => new Date());
    this.trendService = new TrendService({ config: options.config });
  }

  identify(params: IdentifyPatternParams): PatternEvent[] {
    if (!params.code || params.code.trim() === "") {
      throw new PatternInputError("ETF 代码不能为空");
    }
    validateAlignedSeries(
      "日 K",
      params.dailyKlines,
      params.dailyIndicators,
      params.dailyFeatures,
    );
    validateAlignedSeries(
      "周 K",
      params.weeklyKlines,
      params.weeklyIndicators,
      params.weeklyFeatures,
    );
    validateAlignedSeries(
      "月 K",
      params.monthlyKlines,
      params.monthlyIndicators,
      params.monthlyFeatures,
    );
    validateTrendStates(params.trendStates);

    const createdAt = this.now().toISOString();
    const monthlyDirections = this.trendService.identifyDirections(
      {
        code: params.code,
        klines: params.monthlyKlines,
        indicators: params.monthlyIndicators,
        features: params.monthlyFeatures,
      },
      "month",
    );

    const maMatches = params.weeklyKlines.map((_, index) =>
      detectMaConvergenceBreakout(params, index, this.config),
    );
    const rangeMatches = params.weeklyKlines.map((_, index) =>
      detectRangeVolumeBreakout(params, index, this.config),
    );
    const pullbackMatches = params.dailyKlines.map((_, index) =>
      detectBullishLowVolumePullback(
        params,
        index,
        params.trendStates,
        this.config,
      ),
    );
    const recoveryMatches = params.dailyKlines.map((_, index) =>
      detectPullbackTrendRecovery(params, index, this.config),
    );
    const volatilityMatches = params.dailyKlines.map((_, index) =>
      detectVolatilityContractionExpansion(params, index, this.config),
    );
    const multiPeriodMatches = params.dailyKlines.map((_, index) =>
      detectMultiPeriodBullishAlignment(
        params,
        index,
        monthlyDirections,
      ),
    );

    return [
      ...collectPatternEvents(params.code, maMatches, createdAt, this.config),
      ...collectPatternEvents(params.code, rangeMatches, createdAt, this.config),
      ...collectPatternEvents(
        params.code,
        pullbackMatches,
        createdAt,
        this.config,
      ),
      ...collectPatternEvents(
        params.code,
        recoveryMatches,
        createdAt,
        this.config,
      ),
      ...collectPatternEvents(
        params.code,
        volatilityMatches,
        createdAt,
        this.config,
      ),
      ...collectPatternEvents(
        params.code,
        multiPeriodMatches,
        createdAt,
        this.config,
      ),
    ].sort(
      (left, right) =>
        left.triggerDate.localeCompare(right.triggerDate) ||
        left.patternId.localeCompare(right.patternId),
    );
  }
}

export const patternService = new PatternService();
