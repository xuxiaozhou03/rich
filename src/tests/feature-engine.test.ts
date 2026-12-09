import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FeatureConfig,
  FeatureInputError,
  FeatureService,
  featureService,
  type FeatureKline,
  type FeatureValues,
} from "../features/index.js";
import {
  IndicatorService,
  indicatorService,
  type IndicatorPoint,
  type IndicatorValues,
} from "../indicators/index.js";

const nullIndicatorValues = (): IndicatorValues => ({
  sma5: null,
  sma10: null,
  sma20: null,
  sma60: null,
  sma120: null,
  ema12: null,
  ema20: null,
  ema26: null,
  ema60: null,
  macdDIF: null,
  macdDEA: null,
  macdHistogram: null,
  rsi14: null,
  roc20: null,
  roc60: null,
  bollMiddle: null,
  bollUpper: null,
  bollLower: null,
  bollPercentB: null,
  bollWidth: null,
  atr14: null,
  plusDI: null,
  minusDI: null,
  dx: null,
  adx14: null,
});

const makeKlines = (count: number, startDay = 0): FeatureKline[] =>
  Array.from({ length: count }, (_, index) => {
    const close = 20 + index * 0.1;
    const volume = 100 + index * 10;
    return {
      date: new Date(Date.UTC(2024, 0, 1 + startDay + index))
        .toISOString()
        .slice(0, 10),
      open: close - 0.05,
      high: close + 0.5,
      low: close - 0.2,
      close,
      volume,
      amount: volume * close,
    };
  });

const makeIndicators = (klines: FeatureKline[]): IndicatorPoint[] =>
  klines.map((kline, index) => ({
    date: kline.date,
    values: {
      ...nullIndicatorValues(),
      sma5: 11 + index * 0.01,
      sma10: 10.5 + index * 0.01,
      sma20: 10 + index * 0.01,
      sma60: 9.5 + index * 0.01,
      sma120: 9 + index * 0.01,
      bollWidth: 0.21 + index * 0.001,
      atr14: 1.5,
    },
  }));

const closeTo = (
  actual: number | boolean | string | null,
  expected: number,
  message: string,
) => {
  assert.equal(typeof actual, "number", message);
  assert.ok(Math.abs((actual as number) - expected) < 1e-12, message);
};

const populationStd = (values: number[]): number => {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
      values.length,
  );
};

describe("Feature configuration", () => {
  it("uses the fixed first-version windows", () => {
    assert.deepEqual(FeatureConfig, {
      movingAverage: [5, 10, 20, 60, 120],
      slopeWindows: [5, 10, 20, 60],
      pricePositionWindows: [20, 60],
      volatilityWindows: [20, 60],
      volumeWindows: [5, 20],
      returnWindows: [5, 10, 20, 60],
      drawdownWindows: [20, 60],
      bollWidthChangeWindow: 20,
      amountAverageWindow: 20,
    });
  });
});

describe("Feature formulas", () => {
  const klines = makeKlines(81);
  const indicators = makeIndicators(klines);
  const points = featureService.calculate({
    code: "510300.SH",
    period: "day",
    klines,
    indicators,
  });
  const values = points.at(-1)!.values;

  it("calculates moving-average structure", () => {
    closeTo(values.ma5_ma20, 11.8 / 10.8 - 1, "ma5_ma20");
    closeTo(values.ma10_ma20, 11.3 / 10.8 - 1, "ma10_ma20");
    closeTo(values.ma20_ma60, 10.8 / 10.3 - 1, "ma20_ma60");
    closeTo(values.ma60_ma120, 10.3 / 9.8 - 1, "ma60_ma120");
    assert.equal(values.ma20_ma60_ma120, "bullish");
    assert.equal(values.ma_alignment, true);
  });

  it("calculates MA and close slopes", () => {
    closeTo(
      values.ma20_slope5,
      (10.8 / 10.75 - 1) / 5,
      "ma20_slope5",
    );
    closeTo(
      values.ma20_slope10,
      (10.8 / 10.7 - 1) / 10,
      "ma20_slope10",
    );
    closeTo(
      values.ma20_slope20,
      (10.8 / 10.6 - 1) / 20,
      "ma20_slope20",
    );
    closeTo(
      values.ma60_slope10,
      (10.3 / 10.2 - 1) / 10,
      "ma60_slope10",
    );
    closeTo(
      values.ma60_slope20,
      (10.3 / 10.1 - 1) / 20,
      "ma60_slope20",
    );
    closeTo(
      values.ma60_slope60,
      (10.3 / 9.7 - 1) / 60,
      "ma60_slope60",
    );
    closeTo(
      values.close_slope20,
      (28 / 26 - 1) / 20,
      "close_slope20",
    );
    closeTo(
      values.close_slope60,
      (28 / 22 - 1) / 60,
      "close_slope60",
    );
  });

  it("calculates price positions", () => {
    closeTo(values.close_ma5, 28 / 11.8 - 1, "close_ma5");
    closeTo(values.close_ma20, 28 / 10.8 - 1, "close_ma20");
    closeTo(values.close_ma60, 28 / 10.3 - 1, "close_ma60");
    closeTo(values.close_ma120, 28 / 9.8 - 1, "close_ma120");
    closeTo(values.high20_position, 28 / 28.5 - 1, "high20_position");
    closeTo(values.high60_position, 28 / 28.5 - 1, "high60_position");
    closeTo(values.low20_position, 28 / 25.9 - 1, "low20_position");
    closeTo(values.low60_position, 28 / 21.9 - 1, "low60_position");
  });

  it("calculates volatility and Bollinger changes", () => {
    const returns = (start: number, count: number) =>
      Array.from({ length: count }, (_, offset) => {
        const index = start + offset;
        return klines[index]!.close / klines[index - 1]!.close - 1;
      });
    const vol20 = populationStd(returns(61, 20));
    const vol60 = populationStd(returns(21, 60));

    closeTo(values.atr14_ratio, 1.5 / 28, "atr14_ratio");
    closeTo(values.boll_width, 0.29, "boll_width");
    closeTo(
      values.boll_width_change20,
      0.29 / 0.27 - 1,
      "boll_width_change20",
    );
    closeTo(values.volatility20, vol20, "volatility20");
    closeTo(values.volatility60, vol60, "volatility60");
    closeTo(values.volatility_ratio, vol20 / vol60, "volatility_ratio");
  });

  it("calculates volume and amount features", () => {
    const amountAverage =
      klines
        .slice(-20)
        .reduce((sum, kline) => sum + kline.amount!, 0) / 20;

    closeTo(values.volume_ma5, 880, "volume_ma5");
    closeTo(values.volume_ma20, 805, "volume_ma20");
    closeTo(values.volume_ratio5, 900 / 880, "volume_ratio5");
    closeTo(values.volume_ratio20, 900 / 805, "volume_ratio20");
    closeTo(values.volume_change, 900 / 890 - 1, "volume_change");
    closeTo(values.amount_ma20, amountAverage, "amount_ma20");
  });

  it("calculates returns, drawdown and maximum return", () => {
    closeTo(values.return5, 28 / 27.5 - 1, "return5");
    closeTo(values.return10, 28 / 27 - 1, "return10");
    closeTo(values.return20, 28 / 26 - 1, "return20");
    closeTo(values.return60, 28 / 22 - 1, "return60");
    closeTo(values.drawdown20, 0, "drawdown20");
    closeTo(values.drawdown60, 0, "drawdown60");
    closeTo(values.max_return20, 28.5 / 26 - 1, "max_return20");
    closeTo(values.max_return60, 28.5 / 22 - 1, "max_return60");
  });
});

describe("Feature structure and boundaries", () => {
  const klines = makeKlines(130);
  const indicators = makeIndicators(klines);
  const points = featureService.calculate({
    code: "510300.SH",
    period: "day",
    klines,
    indicators,
  });

  it("returns all 42 fields aligned by date", () => {
    assert.equal(points.length, klines.length);
    assert.deepEqual(
      points.map((point) => point.date),
      klines.map((kline) => kline.date),
    );
    assert.equal(Object.keys(points[0]!.values).length, 42);
    for (const point of points) {
      for (const value of Object.values(point.values)) {
        assert.ok(
          typeof value === "string" ||
            value === null ||
            (typeof value === "boolean") ||
            Number.isFinite(value),
        );
      }
    }
  });

  it("applies window minimums", () => {
    assert.equal(points[18]!.values.high20_position, null);
    assert.notEqual(points[19]!.values.high20_position, null);
    assert.equal(points[19]!.values.return20, null);
    assert.notEqual(points[20]!.values.return20, null);
    assert.equal(points[58]!.values.return60, null);
    assert.notEqual(points[60]!.values.return60, null);
  });

  it("propagates null indicator inputs", () => {
    const warmupKlines = makeKlines(10);
    const warmupIndicators = indicatorService.calculate({
      klines: warmupKlines,
      period: "day",
    });
    const warmupFeatures = featureService.calculate({
      code: "510300.SH",
      period: "day",
      klines: warmupKlines,
      indicators: warmupIndicators,
    });
    const latest = warmupFeatures.at(-1)!.values;

    assert.equal(latest.ma5_ma20, null);
    assert.equal(latest.ma_alignment, null);
    assert.equal(latest.ma20_ma60_ma120, "insufficient");
    assert.equal(latest.atr14_ratio, null);
  });

  it("handles mixed MA structure", () => {
    const localIndicators = makeIndicators(klines);
    const latest = localIndicators.at(-1)!;
    latest.values.sma20 = 10;
    latest.values.sma60 = 11;
    latest.values.sma120 = 10.5;
    const latestFeature = featureService
      .calculate({
        code: "510300.SH",
        period: "day",
        klines,
        indicators: localIndicators,
      })
      .at(-1)!;
    assert.equal(latestFeature.values.ma20_ma60_ma120, "mixed");
  });

  it("returns null for zero denominators", () => {
    const zeroKlines = makeKlines(61).map((kline) => ({
      ...kline,
      close: 20,
      open: 20,
      high: 20,
      low: 20,
      volume: 100,
    }));
    const zeroIndicators = makeIndicators(zeroKlines).map((indicator) => ({
      ...indicator,
      values: {
        ...indicator.values,
        bollWidth: 0,
      },
    }));
    const latest = featureService
      .calculate({
        code: "510300.SH",
        period: "day",
        klines: zeroKlines,
        indicators: zeroIndicators,
      })
      .at(-1)!.values;

    assert.equal(latest.boll_width_change20, null);
    assert.equal(latest.volatility_ratio, null);
    assert.equal(latest.volume_ratio5, 1);
    assert.equal(latest.volume_change, 0);
  });

  it("returns null when amount is missing in the window", () => {
    const localKlines = makeKlines(20);
    localKlines[19] = { ...localKlines[19]!, amount: null };
    const localIndicators = makeIndicators(localKlines);
    const latest = featureService
      .calculate({
        code: "510300.SH",
        period: "day",
        klines: localKlines,
        indicators: localIndicators,
      })
      .at(-1)!;

    assert.equal(latest.values.amount_ma20, null);
    assert.notEqual(latest.values.volume_ma20, null);
  });

  it("does not use future data and does not mutate inputs", () => {
    const prefixKlines = klines.slice(0, 100);
    const prefixIndicators = indicators.slice(0, 100);
    const originalKlines = structuredClone(prefixKlines);
    const originalIndicators = structuredClone(prefixIndicators);
    const prefix = featureService.calculate({
      code: "510300.SH",
      period: "day",
      klines: prefixKlines,
      indicators: prefixIndicators,
    });

    assert.deepEqual(prefix, points.slice(0, 100));
    assert.deepEqual(prefixKlines, originalKlines);
    assert.deepEqual(prefixIndicators, originalIndicators);
  });

  it("calculates day, week and month independently and accepts a partial current week", () => {
    const daily = featureService.calculate({
      code: "510300.SH",
      period: "day",
      klines: makeKlines(10),
      indicators: makeIndicators(makeKlines(10)),
    });
    const weeklyKlines = makeKlines(10, 100);
    const weekly = featureService.calculate({
      code: "510300.SH",
      period: "week",
      klines: weeklyKlines,
      indicators: makeIndicators(weeklyKlines),
    });
    const monthlyKlines = makeKlines(10, 200);
    const monthly = featureService.calculate({
      code: "510300.SH",
      period: "month",
      klines: monthlyKlines,
      indicators: makeIndicators(monthlyKlines),
    });
    const currentWeekKlines = makeKlines(1).map((kline) => ({
      ...kline,
      date: "2026-12-09",
    }));
    const currentWeek = featureService.calculate({
      code: "510300.SH",
      period: "week",
      klines: currentWeekKlines,
      indicators: makeIndicators(currentWeekKlines),
    });

    assert.notEqual(daily[9]!.date, weekly[9]!.date);
    assert.notEqual(weekly[9]!.date, monthly[9]!.date);
    assert.equal(currentWeek.length, 1);
    assert.equal(currentWeek[0]!.date, "2026-12-09");
  });
});

describe("Feature input validation", () => {
  const service = new FeatureService();
  const klines = makeKlines(2);
  const indicators = makeIndicators(klines);

  it("rejects mismatched and invalid inputs", () => {
    assert.throws(
      () =>
        service.calculate({
          code: "510300.SH",
          period: "day",
          klines,
          indicators: indicators.slice(0, 1),
        }),
      FeatureInputError,
    );

    const mismatched = structuredClone(indicators);
    mismatched[1] = { ...mismatched[1]!, date: "2025-01-01" };
    assert.throws(
      () =>
        service.calculate({
          code: "510300.SH",
          period: "day",
          klines,
          indicators: mismatched,
        }),
      FeatureInputError,
    );

    const invalidAmount = structuredClone(klines);
    invalidAmount[0] = { ...invalidAmount[0]!, amount: Number.NaN };
    assert.throws(
      () =>
        service.calculate({
          code: "510300.SH",
          period: "day",
          klines: invalidAmount,
          indicators,
        }),
      FeatureInputError,
    );
  });

  it("returns an empty output for empty input", () => {
    assert.deepEqual(
      service.calculate({
        code: "510300.SH",
        period: "month",
        klines: [],
        indicators: [],
      }),
      [],
    );
  });
});

describe("Feature integration", () => {
  it("works with Indicator Engine output", () => {
    const klines = makeKlines(130);
    const indicators = new IndicatorService().calculate({
      klines,
      period: "day",
    });
    const points = featureService.calculate({
      code: "510300.SH",
      period: "day",
      klines,
      indicators,
    });
    const latest: FeatureValues = points.at(-1)!.values;

    assert.equal(points.length, klines.length);
    assert.notEqual(latest.ma5_ma20, null);
    assert.equal(Object.keys(latest).length, 42);
  });
});
