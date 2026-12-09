import type { FeatureKline, FeaturePoint } from "../../features/index.js";
import type { IndicatorPoint } from "../../indicators/index.js";

export class PatternInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PatternInputError";
  }
}

export const validateAlignedSeries = (
  label: string,
  klines: FeatureKline[],
  indicators: IndicatorPoint[],
  features: FeaturePoint[],
): void => {
  if (klines.length !== indicators.length || klines.length !== features.length) {
    throw new PatternInputError(
      `${label} K 线、指标和特征数量不一致`,
    );
  }

  let previousDate: string | null = null;
  for (let index = 0; index < klines.length; index += 1) {
    const kline = klines[index]!;
    if (
      kline.date !== indicators[index]!.date ||
      kline.date !== features[index]!.date
    ) {
      throw new PatternInputError(`${label} 第 ${index + 1} 条日期未对齐`);
    }
    if (previousDate !== null && kline.date <= previousDate) {
      throw new PatternInputError(
        `${label} 日期必须严格升序且不能重复`,
      );
    }
    previousDate = kline.date;
  }
};

export const finite = (value: number | null | undefined): value is number =>
  value !== null &&
  value !== undefined &&
  Number.isFinite(value);

export const latestAtOrBefore = <T extends { date: string }>(
  values: T[],
  date: string,
): T | null => {
  let left = 0;
  let right = values.length - 1;
  let result: T | null = null;

  while (left <= right) {
    const middle = Math.floor((left + right) / 2);
    const item = values[middle]!;
    if (item.date <= date) {
      result = item;
      left = middle + 1;
    } else {
      right = middle - 1;
    }
  }
  return result;
};

export const mean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
