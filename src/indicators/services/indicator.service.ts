import { TradingSignalsAdapter } from "../adapters/trading-signals.adapter.js";
import type {
  CalculateIndicatorParams,
  IndicatorInput,
  IndicatorPoint,
  IndicatorService as IndicatorServiceContract,
  KlinePeriod,
} from "../types/index.js";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const VALID_PERIODS = new Set<KlinePeriod>(["day", "week", "month"]);

export class IndicatorInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IndicatorInputError";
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

const assertFinitePositive = (value: number, field: string, index: number) => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new IndicatorInputError(
      `K 线第 ${index + 1} 条 ${field} 必须是有限正数`,
    );
  }
};

const validateInput = (
  klines: IndicatorInput[],
  period: KlinePeriod,
): void => {
  if (!VALID_PERIODS.has(period)) {
    throw new IndicatorInputError(`不支持的 K 线周期: ${String(period)}`);
  }

  let previousDate: string | null = null;
  for (let index = 0; index < klines.length; index += 1) {
    const kline = klines[index];
    if (!kline) {
      throw new IndicatorInputError(`K 线第 ${index + 1} 条为空`);
    }
    if (!isValidDate(kline.date)) {
      throw new IndicatorInputError(
        `K 线第 ${index + 1} 条日期无效: ${kline.date}`,
      );
    }
    if (previousDate !== null && kline.date <= previousDate) {
      throw new IndicatorInputError(
        `K 线日期必须严格升序且不能重复: ${previousDate}, ${kline.date}`,
      );
    }
    previousDate = kline.date;

    assertFinitePositive(kline.open, "open", index);
    assertFinitePositive(kline.high, "high", index);
    assertFinitePositive(kline.low, "low", index);
    assertFinitePositive(kline.close, "close", index);
    if (!Number.isFinite(kline.volume) || kline.volume < 0) {
      throw new IndicatorInputError(
        `K 线第 ${index + 1} 条 volume 必须是有限非负数`,
      );
    }
    if (
      kline.high < kline.open ||
      kline.high < kline.close ||
      kline.low > kline.open ||
      kline.low > kline.close ||
      kline.high < kline.low
    ) {
      throw new IndicatorInputError(
        `K 线第 ${index + 1} 条 OHLC 关系无效`,
      );
    }
  }
};

export class IndicatorService implements IndicatorServiceContract {
  constructor(private readonly adapter = new TradingSignalsAdapter()) {}

  calculate(params: CalculateIndicatorParams): IndicatorPoint[] {
    const { klines, period } = params;
    validateInput(klines, period);
    const values = this.adapter.calculate(klines);
    return klines.map((kline, index) => ({
      date: kline.date,
      values: values[index]!,
    }));
  }
}

export const indicatorService = new IndicatorService();
