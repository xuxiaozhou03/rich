import type {
  CalculateFeatureParams,
  FeatureKline,
  FeaturePoint,
  FeatureService as FeatureServiceContract,
  FeatureValues,
} from "../types/index.js";
import type {
  IndicatorPoint,
  KlinePeriod,
} from "../../indicators/index.js";
import { calculateMovingAverageFeatures } from "../calculators/moving-average.feature.js";
import { calculateSlopeFeatures } from "../calculators/slope.feature.js";
import { calculatePricePositionFeatures } from "../calculators/price-position.feature.js";
import { calculateVolatilityFeatures } from "../calculators/volatility.feature.js";
import { calculateVolumeFeatures } from "../calculators/volume.feature.js";
import { calculateDrawdownFeatures } from "../calculators/drawdown.feature.js";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const VALID_PERIODS = new Set<KlinePeriod>(["day", "week", "month"]);

export class FeatureInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeatureInputError";
  }
}

const isValidDate = (value: string): boolean => {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const assertFinitePositive = (
  value: number,
  field: string,
  index: number,
) => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new FeatureInputError(
      `K 线第 ${index + 1} 条 ${field} 必须是有限正数`,
    );
  }
};

const validateKline = (kline: FeatureKline, index: number): void => {
  if (!isValidDate(kline.date)) {
    throw new FeatureInputError(
      `K 线第 ${index + 1} 条日期无效: ${kline.date}`,
    );
  }
  assertFinitePositive(kline.open, "open", index);
  assertFinitePositive(kline.high, "high", index);
  assertFinitePositive(kline.low, "low", index);
  assertFinitePositive(kline.close, "close", index);
  if (!Number.isFinite(kline.volume) || kline.volume < 0) {
    throw new FeatureInputError(
      `K 线第 ${index + 1} 条 volume 必须是有限非负数`,
    );
  }
  if (
    kline.amount !== null &&
    (!Number.isFinite(kline.amount) || kline.amount < 0)
  ) {
    throw new FeatureInputError(
      `K 线第 ${index + 1} 条 amount 必须是有限非负数或 null`,
    );
  }
  if (
    kline.high < kline.open ||
    kline.high < kline.close ||
    kline.low > kline.open ||
    kline.low > kline.close ||
    kline.high < kline.low
  ) {
    throw new FeatureInputError(
      `K 线第 ${index + 1} 条 OHLC 关系无效`,
    );
  }
};

const validateIndicator = (
  indicator: IndicatorPoint,
  index: number,
): void => {
  if (!isValidDate(indicator.date)) {
    throw new FeatureInputError(
      `指标第 ${index + 1} 条日期无效: ${indicator.date}`,
    );
  }
  for (const [field, value] of Object.entries(indicator.values)) {
    if (
      value !== null &&
      (typeof value !== "number" || !Number.isFinite(value))
    ) {
      throw new FeatureInputError(
        `指标第 ${index + 1} 条 ${field} 必须是有限数值或 null`,
      );
    }
  }
};

const validateInput = (params: CalculateFeatureParams): void => {
  const { code, period, klines, indicators } = params;
  if (!code || code.trim() === "") {
    throw new FeatureInputError("ETF 代码不能为空");
  }
  if (!VALID_PERIODS.has(period)) {
    throw new FeatureInputError(`不支持的 K 线周期: ${String(period)}`);
  }
  if (klines.length !== indicators.length) {
    throw new FeatureInputError(
      `K 线和指标数量不一致: ${klines.length} != ${indicators.length}`,
    );
  }

  let previousKlineDate: string | null = null;
  for (let index = 0; index < klines.length; index += 1) {
    const kline = klines[index]!;
    const indicator = indicators[index]!;
    validateKline(kline, index);
    validateIndicator(indicator, index);
    if (kline.date !== indicator.date) {
      throw new FeatureInputError(
        `K 线和指标日期不一致: ${kline.date} != ${indicator.date}`,
      );
    }
    if (
      previousKlineDate !== null &&
      kline.date <= previousKlineDate
    ) {
      throw new FeatureInputError(
        `K 线日期必须严格升序且不能重复: ${previousKlineDate}, ${kline.date}`,
      );
    }
    previousKlineDate = kline.date;
  }
};

const calculateValues = (
  klines: FeatureKline[],
  indicators: IndicatorPoint[],
  index: number,
): FeatureValues => ({
  ...calculateMovingAverageFeatures(klines, indicators, index),
  ...calculateSlopeFeatures(klines, indicators, index),
  ...calculatePricePositionFeatures(klines, indicators, index),
  ...calculateVolatilityFeatures(klines, indicators, index),
  ...calculateVolumeFeatures(klines, index),
  ...calculateDrawdownFeatures(klines, index),
});

export class FeatureService implements FeatureServiceContract {
  calculate(params: CalculateFeatureParams): FeaturePoint[] {
    validateInput(params);
    return params.klines.map((kline, index) => ({
      code: params.code,
      period: params.period,
      date: kline.date,
      values: calculateValues(params.klines, params.indicators, index),
    }));
  }
}

export const featureService = new FeatureService();
