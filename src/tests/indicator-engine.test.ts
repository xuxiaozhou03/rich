import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  IndicatorConfig,
  IndicatorInputError,
  IndicatorService,
  indicatorService,
  type IndicatorInput,
  type IndicatorValues,
} from "../indicators/index.js";

const makeKlines = (count: number, startDay = 0): IndicatorInput[] =>
  Array.from({ length: count }, (_, index) => {
    const close = 10 + (startDay + index) * 0.03 + Math.sin(index / 4);
    const date = new Date(Date.UTC(2024, 0, 1 + startDay + index))
      .toISOString()
      .slice(0, 10);
    return {
      date,
      open: close - 0.05,
      high: close + 0.2,
      low: close - 0.2,
      close,
      volume: 1_000 + index * 10,
    };
  });

const firstStableIndex = (
  points: ReturnType<IndicatorService["calculate"]>,
  field: keyof IndicatorValues,
) => points.findIndex((point) => point.values[field] !== null);

describe("Indicator configuration", () => {
  it("uses the fixed first-version parameters", () => {
    assert.deepEqual(IndicatorConfig, {
      sma: [5, 10, 20, 60, 120],
      ema: [12, 20, 26, 60],
      macd: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
      rsi: { period: 14 },
      roc: [20, 60],
      boll: { period: 20, stdDev: 2 },
      atr: { period: 14 },
      adx: { period: 14 },
      dmi: { period: 14 },
    });
  });
});

describe("Indicator service", () => {
  const klines = makeKlines(160);
  const points = indicatorService.calculate({ klines, period: "day" });

  it("returns one finite or null result per input date", () => {
    assert.equal(points.length, klines.length);
    assert.deepEqual(
      points.map((point) => point.date),
      klines.map((kline) => kline.date),
    );

    for (const point of points) {
      for (const value of Object.values(point.values)) {
        assert.ok(
          value === null || (Number.isFinite(value) && !Number.isNaN(value)),
        );
      }
    }
  });

  it("observes each third-party indicator warmup state", () => {
    const expectedWarmups: Array<[keyof IndicatorValues, number]> = [
      ["sma5", 4],
      ["sma10", 9],
      ["sma20", 19],
      ["sma60", 59],
      ["sma120", 119],
      ["ema12", 11],
      ["ema20", 19],
      ["ema26", 25],
      ["ema60", 59],
      ["macdDIF", 25],
      ["macdDEA", 25],
      ["macdHistogram", 25],
      ["rsi14", 14],
      ["roc20", 20],
      ["roc60", 60],
      ["bollMiddle", 19],
      ["bollUpper", 19],
      ["bollLower", 19],
      ["bollPercentB", 19],
      ["bollWidth", 19],
      ["atr14", 13],
      ["plusDI", 13],
      ["minusDI", 13],
      ["dx", 13],
      ["adx14", 26],
    ];

    for (const [field, index] of expectedWarmups) {
      assert.equal(firstStableIndex(points, field), index, field);
    }
  });

  it("maps all supported output fields", () => {
    const latest = points.at(-1)?.values;
    assert.ok(latest);
    assert.equal(Object.keys(latest).length, 25);
    for (const value of Object.values(latest)) {
      assert.equal(typeof value, "number");
    }
  });

  it("does not mutate the input Klines", () => {
    const original = structuredClone(klines);
    indicatorService.calculate({ klines, period: "day" });
    assert.deepEqual(klines, original);
  });

  it("does not use future Klines for earlier results", () => {
    const prefix = indicatorService.calculate({
      klines: klines.slice(0, 100),
      period: "day",
    });
    assert.deepEqual(points.slice(0, 100), prefix);
  });

  it("calculates day, week and month independently", () => {
    const daily = indicatorService.calculate({
      klines: makeKlines(80),
      period: "day",
    });
    const weekly = indicatorService.calculate({
      klines: makeKlines(80, 100),
      period: "week",
    });
    const monthly = indicatorService.calculate({
      klines: makeKlines(80, 200),
      period: "month",
    });

    assert.equal(daily.length, 80);
    assert.equal(weekly.length, 80);
    assert.equal(monthly.length, 80);
    assert.notEqual(daily[79]?.date, weekly[79]?.date);
    assert.notEqual(weekly[79]?.date, monthly[79]?.date);
  });
});

describe("Indicator input validation", () => {
  const service = new IndicatorService();

  it("rejects duplicate, unsorted and invalid Klines", () => {
    const duplicate = makeKlines(2);
    duplicate[1] = { ...duplicate[1]!, date: duplicate[0]!.date };
    assert.throws(
      () => service.calculate({ klines: duplicate, period: "day" }),
      IndicatorInputError,
    );

    const unsorted = makeKlines(2).reverse();
    assert.throws(
      () => service.calculate({ klines: unsorted, period: "day" }),
      IndicatorInputError,
    );

    const invalidPrice = makeKlines(1);
    invalidPrice[0] = { ...invalidPrice[0]!, close: Number.NaN };
    assert.throws(
      () => service.calculate({ klines: invalidPrice, period: "day" }),
      IndicatorInputError,
    );

    const invalidOhlc = makeKlines(1);
    invalidOhlc[0] = { ...invalidOhlc[0]!, high: 1 };
    assert.throws(
      () => service.calculate({ klines: invalidOhlc, period: "day" }),
      IndicatorInputError,
    );
  });

  it("returns an empty result for empty input", () => {
    assert.deepEqual(
      service.calculate({ klines: [], period: "month" }),
      [],
    );
  });

  it("rejects unfinished week and month Klines", () => {
    const serviceWithClock = new IndicatorService(
      undefined,
      () => new Date("2026-12-09T03:00:00.000Z"),
    );
    const currentWeek = makeKlines(1).map((kline) => ({
      ...kline,
      date: "2026-12-09",
    }));
    assert.throws(
      () =>
        serviceWithClock.calculate({
          klines: currentWeek,
          period: "week",
        }),
      IndicatorInputError,
    );

    const currentMonth = makeKlines(1).map((kline) => ({
      ...kline,
      date: "2026-12-01",
    }));
    assert.throws(
      () =>
        serviceWithClock.calculate({
          klines: currentMonth,
          period: "month",
        }),
      IndicatorInputError,
    );
  });
});
