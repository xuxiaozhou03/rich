import { createHash } from "node:crypto";
import { OutcomeConfig } from "../config/index.js";
import {
  calculatePositiveDuration,
  calculateThresholdReach,
} from "../calculators/duration.calculator.js";
import { calculateExcursions } from "../calculators/excursion.calculator.js";
import { calculateOutcomeLabel } from "../calculators/label.calculator.js";
import { calculateFutureReturn } from "../calculators/return.calculator.js";
import type {
  CalculateOutcomeParams,
  OutcomeKline,
  OutcomeMetric,
  OutcomeOverlap,
  OutcomeServiceContract,
  OutcomeWindow,
  PatternOutcome,
} from "../types/index.js";

export class OutcomeCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutcomeCalculationError";
  }
}

const outcomeId = (patternEventId: string): string =>
  createHash("sha256")
    .update(`outcome:${patternEventId}`)
    .digest("hex")
    .slice(0, 24);

const validateKlines = (klines: OutcomeKline[]): void => {
  let previousDate: string | null = null;
  for (let index = 0; index < klines.length; index += 1) {
    const kline = klines[index]!;
    if (previousDate !== null && kline.date <= previousDate) {
      throw new OutcomeCalculationError(
        `日 K 日期必须严格升序且不能重复: ${previousDate}, ${kline.date}`,
      );
    }
    previousDate = kline.date;

    const prices = [kline.open, kline.high, kline.low, kline.close];
    if (prices.some((price) => !Number.isFinite(price) || price <= 0)) {
      throw new OutcomeCalculationError(
        `K 线 ${kline.date} 包含无效价格`,
      );
    }
    if (
      kline.high < kline.low ||
      kline.high < kline.open ||
      kline.high < kline.close ||
      kline.low > kline.open ||
      kline.low > kline.close
    ) {
      throw new OutcomeCalculationError(
        `K 线 ${kline.date} OHLC 关系无效`,
      );
    }
  }
};

const calculateOverlap = (
  params: CalculateOutcomeParams,
): OutcomeOverlap => {
  const previous = params.previousSamePatternEvent;
  if (!previous) {
    return {
      previousSamePatternTriggerDate: null,
      daysSincePreviousSamePattern: null,
      overlapsPreviousSamePattern20D: false,
      overlapsPreviousSamePattern60D: false,
    };
  }

  if (
    previous.code !== params.patternEvent.code ||
    previous.patternId !== params.patternEvent.patternId
  ) {
    throw new OutcomeCalculationError("前序形态事件与当前事件不匹配");
  }
  if (previous.triggerDate >= params.patternEvent.triggerDate) {
    throw new OutcomeCalculationError("前序形态事件日期必须早于当前事件");
  }

  const currentIndex = params.dailyKlines.findIndex(
    (kline) => kline.date === params.patternEvent.triggerDate,
  );
  const previousIndex = params.dailyKlines.findIndex(
    (kline) => kline.date === previous.triggerDate,
  );
  const days =
    currentIndex >= 0 && previousIndex >= 0
      ? currentIndex - previousIndex
      : null;

  return {
    previousSamePatternTriggerDate: previous.triggerDate,
    daysSincePreviousSamePattern: days,
    overlapsPreviousSamePattern20D:
      days !== null && days <= OutcomeConfig.overlap.window20,
    overlapsPreviousSamePattern60D:
      days !== null && days <= OutcomeConfig.overlap.window60,
  };
};

const insufficientMetric = (window: OutcomeWindow): OutcomeMetric => ({
  window,
  futureReturn: null,
  maxFavorableExcursion: null,
  maxAdverseExcursion: null,
  maxHighDay: null,
  minLowDay: null,
  positiveDays: null,
  positiveDayRatio: null,
  gain3Reached: null,
  gain3Days: null,
  gain5Reached: null,
  gain5Days: null,
  gain10Reached: null,
  gain10Days: null,
  withinDrawdown3Pct: null,
  withinDrawdown5Pct: null,
  withinDrawdown10Pct: null,
  label: "insufficient",
});

const calculateMetric = (
  basePrice: number,
  windowRows: OutcomeKline[],
  window: OutcomeWindow,
): OutcomeMetric => {
  if (windowRows.length < window) {
    return insufficientMetric(window);
  }

  const rows = windowRows.slice(0, window);
  const futureReturn = calculateFutureReturn(basePrice, rows);
  const excursion = calculateExcursions(basePrice, rows);
  const duration = calculatePositiveDuration(basePrice, rows);
  const gain3 = calculateThresholdReach(
    basePrice,
    rows,
    OutcomeConfig.gains[0],
  );
  const gain5 = calculateThresholdReach(
    basePrice,
    rows,
    OutcomeConfig.gains[1],
  );
  const gain10 = calculateThresholdReach(
    basePrice,
    rows,
    OutcomeConfig.gains[2],
  );

  return {
    window,
    futureReturn,
    maxFavorableExcursion: excursion.maxFavorableExcursion,
    maxAdverseExcursion: excursion.maxAdverseExcursion,
    maxHighDay: excursion.maxHighDay,
    minLowDay: excursion.minLowDay,
    positiveDays: duration.positiveDays,
    positiveDayRatio: duration.positiveDayRatio,
    gain3Reached: gain3.reached,
    gain3Days: gain3.days,
    gain5Reached: gain5.reached,
    gain5Days: gain5.days,
    gain10Reached: gain10.reached,
    gain10Days: gain10.days,
    withinDrawdown3Pct:
      excursion.maxAdverseExcursion >= OutcomeConfig.drawdowns[0] - 1e-12,
    withinDrawdown5Pct:
      excursion.maxAdverseExcursion >= OutcomeConfig.drawdowns[1] - 1e-12,
    withinDrawdown10Pct:
      excursion.maxAdverseExcursion >= OutcomeConfig.drawdowns[2] - 1e-12,
    label: calculateOutcomeLabel(
      window,
      futureReturn,
      excursion.maxFavorableExcursion,
      excursion.maxAdverseExcursion,
    ),
  };
};

export class OutcomeService implements OutcomeServiceContract {
  constructor(private readonly now: () => Date = () => new Date()) {}

  calculate(params: CalculateOutcomeParams): PatternOutcome {
    validateKlines(params.dailyKlines);
    const triggerIndex = params.dailyKlines.findIndex(
      (kline) => kline.date === params.patternEvent.triggerDate,
    );
    if (triggerIndex < 0) {
      throw new OutcomeCalculationError(
        `找不到形态触发日 K: ${params.patternEvent.triggerDate}`,
      );
    }
    const baseKline = params.dailyKlines[triggerIndex]!;
    if (!Number.isFinite(baseKline.close) || baseKline.close <= 0) {
      throw new OutcomeCalculationError("触发日收盘价无效");
    }

    const futureRows = params.dailyKlines.slice(triggerIndex + 1);
    const timestamp = this.now().toISOString();

    return {
      id: outcomeId(params.patternEvent.id),
      patternEventId: params.patternEvent.id,
      code: params.patternEvent.code,
      patternId: params.patternEvent.patternId,
      triggerDate: params.patternEvent.triggerDate,
      basePrice: baseKline.close,
      overlap: calculateOverlap(params),
      metrics: OutcomeConfig.windows.map((window) =>
        calculateMetric(baseKline.close, futureRows, window),
      ),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  }
}

export const outcomeService = new OutcomeService();
