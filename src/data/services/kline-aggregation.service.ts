import type { KlinePeriod } from "../../indicators/index.js";

export interface AggregationKline {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number | null;
}

export class KlineAggregationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KlineAggregationError";
  }
}

const toDate = (value: string): Date =>
  new Date(`${value}T00:00:00.000Z`);

const weekKey = (value: string): string => {
  const date = toDate(value);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
};

const periodKey = (date: string, period: KlinePeriod): string => {
  if (period === "week") {
    return weekKey(date);
  }
  if (period === "month") {
    return date.slice(0, 7);
  }
  return date;
};

const aggregateGroup = <T extends AggregationKline>(
  rows: T[],
): AggregationKline => {
  const first = rows[0]!;
  const last = rows.at(-1)!;
  return {
    date: last.date,
    open: first.open,
    high: Math.max(...rows.map((row) => row.high)),
    low: Math.min(...rows.map((row) => row.low)),
    close: last.close,
    volume: rows.reduce((sum, row) => sum + row.volume, 0),
    amount: rows.every((row) => row.amount !== null)
      ? rows.reduce((sum, row) => sum + row.amount!, 0)
      : null,
  };
};

export class KlineAggregationService {
  aggregate<T extends AggregationKline>(
    klines: readonly T[],
    period: KlinePeriod,
    asOfDate?: string,
  ): AggregationKline[] {
    let previousDate: string | null = null;
    const filtered: T[] = [];

    for (const kline of klines) {
      if (asOfDate && kline.date > asOfDate) {
        continue;
      }
      if (
        previousDate !== null &&
        kline.date <= previousDate
      ) {
        throw new KlineAggregationError(
          `日 K 日期必须严格升序且不能重复: ${previousDate}, ${kline.date}`,
        );
      }
      previousDate = kline.date;
      filtered.push(kline);
    }

    if (period === "day") {
      return filtered.map((kline) => ({
        date: kline.date,
        open: kline.open,
        high: kline.high,
        low: kline.low,
        close: kline.close,
        volume: kline.volume,
        amount: kline.amount ?? null,
      }));
    }

    const groups = new Map<string, T[]>();
    for (const kline of filtered) {
      const key = periodKey(kline.date, period);
      const group = groups.get(key);
      if (group) {
        group.push(kline);
      } else {
        groups.set(key, [kline]);
      }
    }

    return [...groups.values()]
      .map((group) => aggregateGroup(group))
      .sort((left, right) => left.date.localeCompare(right.date));
  }
}

export const klineAggregationService = new KlineAggregationService();
