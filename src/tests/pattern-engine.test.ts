import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  KlineAggregationService,
} from "../data/services/kline-aggregation.service.js";
import type {
  FeatureKline,
  FeaturePoint,
  FeatureValues,
} from "../features/index.js";
import type {
  IndicatorPoint,
  IndicatorValues,
} from "../indicators/index.js";
import {
  collectPatternEvents,
  PatternService,
} from "../patterns/services/pattern.service.js";
import { PatternAnalysisService } from "../patterns/services/pattern-analysis.service.js";
import { PatternConfig } from "../patterns/config/index.js";
import {
  identifyDirection,
  TrendService,
} from "../patterns/services/trend.service.js";
import { detectMaConvergenceBreakout } from "../patterns/detectors/ma-convergence-breakout.js";
import { detectRangeVolumeBreakout } from "../patterns/detectors/range-volume-breakout.js";
import { detectBullishLowVolumePullback } from "../patterns/detectors/bullish-low-volume-pullback.js";
import { detectPullbackTrendRecovery } from "../patterns/detectors/pullback-trend-recovery.js";
import { detectVolatilityContractionExpansion } from "../patterns/detectors/volatility-contraction-expansion.js";
import { detectMultiPeriodBullishAlignment } from "../patterns/detectors/multi-period-bullish-alignment.js";
import type {
  IdentifyPatternParams,
  IdentifyTrendParams,
  TrendSnapshot,
  TrendState,
} from "../patterns/types/index.js";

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

const nullFeatureValues = (): FeatureValues => ({
  ma5_ma20: null,
  ma10_ma20: null,
  ma20_ma60: null,
  ma60_ma120: null,
  ma20_ma60_ma120: "insufficient",
  ma_alignment: null,
  ma20_slope5: null,
  ma20_slope10: null,
  ma20_slope20: null,
  ma60_slope10: null,
  ma60_slope20: null,
  ma60_slope60: null,
  close_slope20: null,
  close_slope60: null,
  close_ma5: null,
  close_ma20: null,
  close_ma60: null,
  close_ma120: null,
  high20_position: null,
  high60_position: null,
  low20_position: null,
  low60_position: null,
  atr14_ratio: null,
  boll_width: null,
  boll_width_change20: null,
  volatility20: null,
  volatility60: null,
  volatility_ratio: null,
  volume_ma5: null,
  volume_ma20: null,
  volume_ratio5: null,
  volume_ratio20: null,
  volume_change: null,
  amount_ma20: null,
  return5: null,
  return10: null,
  return20: null,
  return60: null,
  drawdown20: null,
  drawdown60: null,
  max_return20: null,
  max_return60: null,
});

const dateAt = (index: number, start = 0): string =>
  new Date(Date.UTC(2024, 0, 1 + start + index))
    .toISOString()
    .slice(0, 10);

const makeKline = (
  index: number,
  overrides: Partial<FeatureKline> = {},
): FeatureKline => ({
  date: dateAt(index),
  open: 99,
  high: 101,
  low: 88,
  close: 100,
  volume: 100,
  amount: 10_000,
  ...overrides,
});

const makeIndicators = (
  count: number,
  overrides: Record<number, Partial<IndicatorValues>> = {},
): IndicatorPoint[] =>
  Array.from({ length: count }, (_, index) => ({
    date: dateAt(index),
    values: {
      ...nullIndicatorValues(),
      sma20: 99,
      sma60: 90,
      sma120: 80,
      adx14: 30,
      plusDI: 30,
      minusDI: 10,
      ...overrides[index],
    },
  }));

const makeFeatures = (
  count: number,
  overrides: Record<number, Partial<FeatureValues>> = {},
): FeaturePoint[] =>
  Array.from({ length: count }, (_, index) => ({
    code: "TEST.SH",
    period: "week" as const,
    date: dateAt(index),
    values: {
      ...nullFeatureValues(),
      ma20_slope10: 0.01,
      ma60_slope10: 0.01,
      ...overrides[index],
    },
  }));

const makeTrendParams = (
  count: number,
  options: {
    indicator?: Record<number, Partial<IndicatorValues>>;
    feature?: Record<number, Partial<FeatureValues>>;
    kline?: Record<number, Partial<FeatureKline>>;
  } = {},
): IdentifyTrendParams => ({
  code: "TEST.SH",
  klines: Array.from({ length: count }, (_, index) =>
    makeKline(index, options.kline?.[index]),
  ),
  indicators: makeIndicators(count, options.indicator),
  features: makeFeatures(count, options.feature).map((point) => ({
    ...point,
    period: "week",
  })),
});

const trendValues = (
  overrides: Partial<TrendState["values"]> = {},
): TrendState["values"] => ({
  ma20: 110,
  ma60: 100,
  ma120: 90,
  adx14: 30,
  plusDI: 30,
  minusDI: 10,
  ma20Slope10: 0.01,
  ma60Slope10: 0.01,
  ...overrides,
});

const trendState = (
  date: string,
  direction: TrendState["direction"],
  overrides: Partial<TrendState["values"]> = {},
): TrendState => ({
  code: "TEST.SH",
  date,
  direction,
  phase: "ongoing",
  period: "week",
  values: trendValues(overrides),
});

const monthlyBull = (date: string): TrendSnapshot => ({
  code: "TEST.SH",
  date,
  direction: "strong_bullish",
  period: "month",
});

describe("Kline aggregation", () => {
  const service = new KlineAggregationService();
  const daily = [
    makeKline(0, {
      date: "2024-01-01",
      open: 10,
      high: 12,
      low: 9,
      close: 11,
      volume: 100,
      amount: 1000,
    }),
    makeKline(1, {
      date: "2024-01-02",
      open: 11,
      high: 14,
      low: 10,
      close: 13,
      volume: 200,
      amount: 2000,
    }),
    makeKline(2, {
      date: "2024-01-08",
      open: 13,
      high: 15,
      low: 12,
      close: 14,
      volume: 300,
      amount: null,
    }),
  ];

  it("aggregates partial natural weeks and months", () => {
    const weekly = service.aggregate(daily, "week");
    assert.deepEqual(weekly, [
      {
        date: "2024-01-02",
        open: 10,
        high: 14,
        low: 9,
        close: 13,
        volume: 300,
        amount: 3000,
      },
      {
        date: "2024-01-08",
        open: 13,
        high: 15,
        low: 12,
        close: 14,
        volume: 300,
        amount: null,
      },
    ]);
    const monthly = service.aggregate(daily, "month");
    assert.equal(monthly.length, 1);
    assert.equal(monthly[0]?.date, "2024-01-08");
    assert.equal(monthly[0]?.amount, null);
  });

  it("reconstructs data as of a historical observation date", () => {
    const weekly = service.aggregate(daily, "week", "2024-01-02");
    assert.equal(weekly.length, 1);
    assert.equal(weekly[0]?.close, 13);
    assert.equal(weekly[0]?.date, "2024-01-02");
  });
});

describe("Trend direction", () => {
  it("identifies all six direction states", () => {
    assert.equal(identifyDirection(trendValues()), "strong_bullish");
    assert.equal(
      identifyDirection(trendValues({ ma60: 95, ma120: 100 })),
      "bullish",
    );
    assert.equal(
      identifyDirection(trendValues({ ma20: 100, ma60: 100 })),
      "sideways",
    );
    assert.equal(
      identifyDirection(
        trendValues({
          ma20: 90,
          ma60: 100,
          ma120: 95,
          ma20Slope10: -0.01,
          ma60Slope10: -0.01,
          plusDI: 10,
          minusDI: 30,
        }),
      ),
      "bearish",
    );
    assert.equal(
      identifyDirection(
        trendValues({
          ma20: 90,
          ma60: 100,
          ma120: 110,
          ma20Slope10: -0.01,
          ma60Slope10: -0.02,
          plusDI: 10,
          minusDI: 30,
        }),
      ),
      "strong_bearish",
    );
    assert.equal(
      identifyDirection(trendValues({ ma120: null })),
      "insufficient",
    );
  });
});

describe("Trend phases", () => {
  const service = new TrendService();
  const last = (params: IdentifyTrendParams) =>
    service.identify(params).at(-1)!;

  it("identifies ongoing and sideways", () => {
    assert.equal(last(makeTrendParams(22)).phase, "ongoing");
    assert.equal(
      last(
        makeTrendParams(22, {
          indicator: {
            21: { sma20: 100, sma60: 100 },
          },
          feature: {
            21: { ma20_slope10: 0 },
          },
        }),
      ).phase,
      "sideways",
    );
  });

  it("identifies ending before other bullish states", () => {
    const state = last(
      makeTrendParams(22, {
        indicator: {
          21: { sma20: 80, sma60: 90, sma120: 80 },
        },
        feature: { 21: { ma20_slope10: -0.01 } },
      }),
    );
    assert.equal(state.phase, "ending");
  });

  it("identifies starting, pullback and accelerating", () => {
    const starting = last(
      makeTrendParams(22, {
        indicator: {
          20: { sma20: 100, sma60: 100 },
          21: { sma20: 110, sma60: 100 },
        },
        feature: { 20: { ma20_slope10: 0 }, 21: { ma20_slope10: 0.01 } },
        kline: {
          21: { open: 149, high: 151, low: 100, close: 150 },
        },
      }),
    );
    assert.equal(starting.phase, "starting");

    const pullback = last(
      makeTrendParams(22, {
        indicator: { 21: { sma20: 100, sma60: 90 } },
        kline: { 21: { open: 97, high: 97, low: 89, close: 96 } },
      }),
    );
    assert.equal(pullback.phase, "pullback");

    const accelerating = last(
      makeTrendParams(22, {
        indicator: { 21: { sma20: 99 } },
        feature: { 21: { ma20_slope10: 0.02 } },
        kline: { 21: { close: 102, open: 100, high: 103 } },
      }),
    );
    assert.equal(accelerating.phase, "accelerating");
  });

  it("identifies recovering from a prior pullback", () => {
    const recovered = last(
      makeTrendParams(22, {
        indicator: {
          20: { sma20: 100, sma60: 90 },
          21: { sma20: 100, sma60: 90 },
        },
        kline: {
          20: { open: 97, high: 97, low: 89, close: 96 },
          21: { open: 100, high: 103, low: 99, close: 102 },
        },
      }),
    );
    assert.equal(recovered.phase, "recovering");
  });

  it("identifies weakening and insufficient", () => {
    const weakening = last(
      makeTrendParams(22, {
        indicator: {
          11: { adx14: 30 },
          21: { adx14: 15, sma20: 99, sma60: 90 },
        },
        feature: { 21: { ma20_slope10: -0.01 } },
        kline: { 21: { close: 95, open: 96, high: 97 } },
      }),
    );
    assert.equal(weakening.phase, "weakening");
    assert.ok(
      service
        .identify(makeTrendParams(10))
        .every((state) => state.phase === "insufficient"),
    );
  });
});

describe("Pattern detectors", () => {
  it("detects MA convergence breakout", () => {
    const weeklyKlines = Array.from({ length: 22 }, (_, index) =>
      makeKline(index, {
        close: index === 21 ? 110 : 100,
        high: index === 21 ? 111 : 100,
        volume: index === 21 ? 200 : 100,
      }),
    );
    const params = {
      weeklyKlines,
      weeklyFeatures: makeFeatures(22).map((point) => ({
        ...point,
        values: { ...point.values, ma20_ma60: 0 },
      })),
      weeklyIndicators: makeIndicators(22, { 21: { sma20: 105 } }),
    } as unknown as IdentifyPatternParams;
    assert.equal(detectMaConvergenceBreakout(params, 21).matched, true);
  });

  it("detects range volume breakout", () => {
    const weeklyKlines = Array.from({ length: 22 }, (_, index) =>
      makeKline(index, {
        high: index === 21 ? 101 : 100,
        low: 95,
        close: index === 21 ? 101 : 97,
        volume: index === 21 ? 160 : 100,
      }),
    );
    const params = {
      weeklyKlines,
      weeklyIndicators: makeIndicators(22, { 21: { sma20: 99 } }),
    } as unknown as IdentifyPatternParams;
    assert.equal(detectRangeVolumeBreakout(params, 21).matched, true);
  });

  it("detects bullish low-volume pullback", () => {
    const dailyKlines = Array.from({ length: 30 }, (_, index) =>
      makeKline(index, {
        date: dateAt(index),
        close: 100 - Math.max(0, index - 24),
        open: 101 - Math.max(0, index - 24),
        high: 101,
        low: 90,
        volume: index >= 25 ? 10 : 100,
      }),
    );
    const params = {
      dailyKlines,
      trendStates: [trendState(dateAt(0), "strong_bullish", { ma60: 90 })],
    } as unknown as IdentifyPatternParams;
    assert.equal(detectBullishLowVolumePullback(params, 29).matched, true);
  });

  it("detects pullback trend recovery", () => {
    const dailyKlines = Array.from({ length: 30 }, (_, index) => {
      const closes: Record<number, number> = {
        24: 100,
        25: 99,
        26: 98,
        27: 97,
        28: 96,
        29: 99,
      };
      const close = closes[index] ?? 100;
      return makeKline(index, {
        date: dateAt(index),
        close,
        open: close - 1,
        high: close + 1,
        low: 90,
        volume: index === 29 ? 200 : index >= 25 ? 10 : 100,
      });
    });
    const params = {
      dailyKlines,
      dailyIndicators: makeIndicators(30, { 29: { sma20: 95 } }),
      trendStates: [trendState(dateAt(0), "strong_bullish", { ma60: 90 })],
    } as unknown as IdentifyPatternParams;
    assert.equal(detectPullbackTrendRecovery(params, 29).matched, true);
  });

  it("detects volatility contraction expansion using linear quantile", () => {
    const count = 100;
    const dailyKlines = Array.from({ length: count }, (_, index) =>
      makeKline(index, {
        date: dateAt(index),
        high: index === 99 ? 106 : 100,
        close: index === 99 ? 105 : 98,
        volume: index === 99 ? 200 : 100,
      }),
    );
    const dailyFeatures = makeFeatures(count).map((point, index) => ({
      ...point,
      period: "day" as const,
      values: {
        ...point.values,
        boll_width: index === 99 ? 0.01 : 0.2,
      },
    }));
    const params = {
      dailyKlines,
      dailyFeatures,
      dailyIndicators: makeIndicators(count, { 99: { sma20: 100 } }),
    } as unknown as IdentifyPatternParams;
    const match = detectVolatilityContractionExpansion(params, 99);
    assert.equal(match.values.historicalQuantile, 0.2);
    assert.equal(match.matched, true);
  });

  it("detects multi-period bullish alignment", () => {
    const current = makeKline(0);
    const params = {
      dailyKlines: [current],
      dailyFeatures: makeFeatures(1, {
        0: { close_ma20: 0.1, ma20_slope10: 0.02 },
      }),
      trendStates: [trendState(current.date, "strong_bullish")],
    } as unknown as IdentifyPatternParams;
    assert.equal(
      detectMultiPeriodBullishAlignment(
        params,
        0,
        [monthlyBull(current.date)],
      ).matched,
      true,
    );
  });
});

describe("Pattern event lifecycle", () => {
  it("does not duplicate active events and expires immediate patterns", () => {
    const dailyKlines = Array.from({ length: 3 }, (_, index) =>
      makeKline(index, {
        close: 100 + index,
        open: 99 + index,
        high: 101 + index,
      }),
    );
    const dailyFeatures = makeFeatures(3, {
      0: { close_ma20: 0.1, ma20_slope10: 0.01 },
      1: { close_ma20: 0.1, ma20_slope10: 0.02 },
      2: { close_ma20: -0.1, ma20_slope10: -0.01 },
    }).map((point) => ({ ...point, period: "day" as const }));
    const weeklyKlines = [makeKline(0, { high: 101, close: 100 })];
    const weeklyIndicators = makeIndicators(1);
    const weeklyFeatures = makeFeatures(1);
    const monthlyKlines = [makeKline(0)];
    const monthlyIndicators = makeIndicators(1);
    const monthlyFeatures = makeFeatures(1).map((point) => ({
      ...point,
      period: "month" as const,
    }));
    const service = new PatternService(
      {
        config: PatternConfig,
        now: () => new Date("2026-12-09T00:00:00.000Z"),
      },
    );
    const events = service.identify({
      code: "TEST.SH",
      dailyKlines,
      weeklyKlines,
      monthlyKlines,
      dailyIndicators: makeIndicators(3),
      weeklyIndicators,
      monthlyIndicators,
      dailyFeatures,
      weeklyFeatures,
      monthlyFeatures,
      trendStates: [trendState(dailyKlines[0]!.date, "strong_bullish")],
    });
    const multi = events.filter(
      (event) => event.patternId === "MULTI_PERIOD_BULLISH_ALIGNMENT",
    );

    assert.equal(multi.length, 1);
    assert.equal(multi[0]?.triggerDate, dailyKlines[0]!.date);
    assert.equal(multi[0]?.status, "expired");
    assert.equal(multi[0]?.createdAt, "2026-12-09T00:00:00.000Z");
    assert.equal(multi[0]?.conditions.length, 4);
  });

  it("expires daily events after five consecutive failures", () => {
    const matches = [
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ].map((matched, index) => ({
      patternId: "BULLISH_LOW_VOLUME_PULLBACK" as const,
      period: "day" as const,
      triggerDate: dateAt(index),
      matched,
      values: {},
      conditions: [],
      expiryRule: "daily" as const,
    }));
    const events = collectPatternEvents(
      "TEST.SH",
      matches,
      "2026-12-09T00:00:00.000Z",
    );
    assert.equal(events.length, 1);
    assert.equal(events[0]?.status, "expired");
  });

  it("expires weekly events after two failures and allows a new trigger", () => {
    const matches = [true, false, false, true].map((matched, index) => ({
      patternId: "MA_CONVERGENCE_BREAKOUT" as const,
      period: "week" as const,
      triggerDate: dateAt(index),
      matched,
      values: {},
      conditions: [],
      expiryRule: "weekly" as const,
    }));
    const events = collectPatternEvents(
      "TEST.SH",
      matches,
      "2026-12-09T00:00:00.000Z",
    );
    assert.equal(events.length, 2);
    assert.equal(events[0]?.status, "expired");
    assert.equal(events[1]?.status, "active");
  });
});

describe("Pattern analysis integration", () => {
  it("reaggregates daily data and produces the current partial weekly state", async () => {
    const dailyKlines = Array.from({ length: 520 }, (_, index) => {
      const close = 10 + index * 0.02;
      return makeKline(index, {
        open: close - 0.05,
        high: close + 0.1,
        low: close - 0.1,
        close,
        volume: 1000 + index,
        amount: (1000 + index) * close,
      });
    });
    let persistedTrends: TrendState[] = [];
    const trendRepository = {
      async upsertMany(states: TrendState[]) {
        persistedTrends = structuredClone(states);
      },
      async replaceForCode(_code: string, states: TrendState[]) {
        persistedTrends = structuredClone(states);
      },
    };
    const patternRepository = {
      async list() {
        return [];
      },
      async upsertMany() {},
      async expire() {},
    };
    const service = new PatternAnalysisService(
      trendRepository as never,
      patternRepository as never,
    );
    const result = await service.analyze({
      code: "TEST.SH",
      dailyKlines,
    });
    const latest = result.trendStates.at(-1)!;

    assert.equal(result.asOfDate, dailyKlines.at(-1)!.date);
    assert.equal(latest.date, dailyKlines.at(-1)!.date);
    assert.notEqual(latest.values.ma60Slope10, null);
    assert.ok(persistedTrends.length > result.trendStates.length);
    assert.deepEqual(
      [...new Set(persistedTrends.map((state) => state.period))].sort(),
      ["day", "month", "week"],
    );
  });
});
