import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PatternEvent, TrendState } from "../patterns/index.js";
import { PatternConfig } from "../patterns/index.js";
import type {
  OutcomeMetric,
  PatternOutcome,
} from "../outcomes/index.js";
import {
  mean,
  median,
  quantile,
  sampleLevel,
  sampleStandardDeviation,
} from "../research/calculators/basic-stats.calculator.js";
import { wilsonInterval } from "../research/calculators/confidence-interval.calculator.js";
import { applyPatternOverrides } from "../research/config/pattern-overrides.js";
import { filterCandidates } from "../research/filters/sample.filter.js";
import {
  ResearchService,
  type ResearchSourceData,
} from "../research/services/research.service.js";
import type {
  ResearchConfig,
  ResearchGroupResult,
} from "../research/types/index.js";

const dateAt = (index: number): string =>
  new Date(Date.UTC(2024, 0, 1 + index))
    .toISOString()
    .slice(0, 10);

const makeEvent = (
  index: number,
  overrides: Partial<PatternEvent> = {},
): PatternEvent => ({
  id: `event-${index}-${overrides.code ?? "510300.SH"}`,
  code: "510300.SH",
  patternId: "MA_CONVERGENCE_BREAKOUT",
  period: "week",
  triggerDate: dateAt(index),
  status: "expired",
  values: {},
  conditions: [],
  createdAt: "2026-12-09T00:00:00.000Z",
  ...overrides,
});

const makeMetric = (
  window: 5 | 10 | 20 | 40 | 60,
  overrides: Partial<OutcomeMetric> = {},
): OutcomeMetric => ({
  window,
  futureReturn: 0.1,
  maxFavorableExcursion: 0.12,
  maxAdverseExcursion: -0.02,
  maxHighDay: 8,
  minLowDay: 2,
  positiveDays: Math.round(window * 0.6),
  positiveDayRatio: 0.6,
  gain3Reached: true,
  gain3Days: 2,
  gain5Reached: true,
  gain5Days: 4,
  gain10Reached: window >= 20,
  gain10Days: window >= 20 ? 10 : null,
  withinDrawdown3Pct: true,
  withinDrawdown5Pct: true,
  withinDrawdown10Pct: true,
  label:
    window >= 20 ? "sustained_uptrend" : "positive",
  ...overrides,
});

const makeOutcome = (
  event: PatternEvent,
  metrics: OutcomeMetric[],
): PatternOutcome => ({
  id: `outcome-${event.id}`,
  patternEventId: event.id,
  code: event.code,
  patternId: event.patternId,
  triggerDate: event.triggerDate,
  basePrice: 100,
  overlap: {
    previousSamePatternTriggerDate: null,
    daysSincePreviousSamePattern: null,
    overlapsPreviousSamePattern20D: false,
    overlapsPreviousSamePattern60D: false,
  },
  metrics,
  createdAt: "2026-12-09T00:00:00.000Z",
  updatedAt: "2026-12-09T00:00:00.000Z",
});

const makeTrend = (
  code: string,
  date: string,
  direction: TrendState["direction"],
  phase: TrendState["phase"],
): TrendState => ({
  code,
  date,
  direction,
  phase,
  period: "week",
  values: {
    ma20: 100,
    ma60: 90,
    ma120: 80,
    adx14: 30,
    plusDI: 30,
    minusDI: 10,
    ma20Slope10: 0.01,
    ma60Slope10: 0.01,
  },
});

const source = (
  events: PatternEvent[],
  outcomes: PatternOutcome[],
): ResearchSourceData => ({
  events,
  outcomes,
  trends: events.map((event) =>
    makeTrend(
      event.code,
      event.triggerDate,
      "strong_bullish",
      "ongoing",
    ),
  ),
  etfs: [
    { code: "510300.SH", category: "大盘" },
    { code: "159915.SZ", category: "双创" },
  ],
  tradingDatesByCode: new Map([
    [
      "510300.SH",
      Array.from({ length: 130 }, (_, index) => dateAt(index)),
    ],
    [
      "159915.SZ",
      Array.from({ length: 130 }, (_, index) => dateAt(index)),
    ],
  ]),
  maxDataDate: dateAt(129),
});

const config = (overrides: Partial<ResearchConfig> = {}): ResearchConfig => ({
  name: "test",
  patternIds: ["MA_CONVERGENCE_BREAKOUT"],
  windows: [5, 20],
  sampleMode: "all",
  groupBy: ["pattern"],
  ...overrides,
});

describe("Research basic statistics", () => {
  it("calculates mean, median, sample std and linear quantiles", () => {
    const values = [3, 1, 2, 4];
    assert.equal(mean(values), 2.5);
    assert.equal(median(values), 2.5);
    assert.equal(sampleStandardDeviation(values), Math.sqrt(5 / 3));
    assert.equal(quantile(values, 0.25), 1.75);
    assert.equal(quantile(values, 0.75), 3.25);
    assert.equal(sampleStandardDeviation([1]), null);
  });

  it("calculates Wilson intervals and sample levels", () => {
    const interval = wilsonInterval(5, 10)!;
    assert.ok(Math.abs(interval[0] - 0.236593) < 0.0001);
    assert.ok(Math.abs(interval[1] - 0.763407) < 0.0001);
    assert.equal(wilsonInterval(0, 0), null);
    assert.equal(sampleLevel(9), "insufficient");
    assert.equal(sampleLevel(10), "low");
    assert.equal(sampleLevel(30), "medium");
    assert.equal(sampleLevel(100), "high");
  });
});

describe("Research filtering and grouping", () => {
  const events = Array.from({ length: 6 }, (_, index) =>
    makeEvent(index, { id: `event-${index}` }),
  );
  const outcomes = events.map((event) =>
    makeOutcome(event, [
      makeMetric(5, {
        futureReturn: [0.01, 0.02, 0.03, -0.01, -0.02, -0.03][
          Number(event.id.split("-")[1])
        ]!,
      }),
      makeMetric(20),
    ]),
  );
  const service = new ResearchService();
  const results = service.calculateGroups(config(), source(events, outcomes));

  it("produces complete, traceable group statistics", () => {
    const result = results.find((item) => item.window === 5)!;
    assert.equal(result.eventCount, 6);
    assert.equal(result.validSampleCount, 6);
    assert.equal(result.incompleteSampleCount, 0);
    assert.ok(Math.abs(result.returnStats.mean!) < 1e-12);
    assert.ok(Math.abs(result.returnStats.median!) < 1e-12);
    assert.equal(result.returnStats.positiveRate, 0.5);
    assert.notEqual(result.returnStats.positiveRateCI, null);
    assert.equal(result.targetStats.gain5ReachedCount, 6);
    assert.equal(result.targetStats.gain10MissedCount, 6);
    assert.equal(result.riskStats.maeQ10, -0.02);
    assert.equal(result.durationStats.meanMaxHighDay, 8);
    assert.deepEqual(
      result.sampleEventIds,
      events.map((event) => event.id),
    );
  });

  it("applies ETF, category, date and trend filters", () => {
    const filteredEvents = [
      makeEvent(10, {
        id: "a",
        code: "510300.SH",
      }),
      makeEvent(20, {
        id: "b",
        code: "159915.SZ",
      }),
      makeEvent(30, {
        id: "c",
        code: "510300.SH",
      }),
    ];
    const filteredOutcomes = filteredEvents.map((event) =>
      makeOutcome(event, [makeMetric(5), makeMetric(20)]),
    );
    const data = source(filteredEvents, filteredOutcomes);
    data.trends = [
      makeTrend("510300.SH", dateAt(10), "strong_bullish", "ongoing"),
      makeTrend("510300.SH", dateAt(30), "bearish", "weakening"),
      makeTrend("159915.SZ", dateAt(20), "strong_bullish", "ongoing"),
    ];
    const filtered = service.calculateGroups(
      config({
        etfCodes: ["510300.SH"],
        categories: ["大盘"],
        startDate: dateAt(10),
        endDate: dateAt(20),
        directions: ["strong_bullish"],
      }),
      data,
    );
    assert.deepEqual(
      filtered[0]?.sampleEventIds,
      ["a"],
    );
  });

  it("excludes incomplete windows and does not write zeros", () => {
    const incompleteEvent = makeEvent(1, { id: "incomplete" });
    const data = source([incompleteEvent], [
      makeOutcome(incompleteEvent, [
        makeMetric(5, {
          futureReturn: null,
          maxFavorableExcursion: null,
          maxAdverseExcursion: null,
          label: "insufficient",
        }),
      ]),
    ]);
    const result = service.calculateGroups(config(), data)[0]!;
    assert.equal(result.eventCount, 1);
    assert.equal(result.validSampleCount, 0);
    assert.equal(result.incompleteSampleCount, 1);
    assert.equal(result.returnStats.mean, null);
    assert.equal(result.returnStats.positiveRate, null);
    assert.deepEqual(result.sampleEventIds, []);
  });
});

describe("Research non-overlapping samples", () => {
  it("compares each candidate with the latest retained event", () => {
    const indices = [0, 20, 45, 61, 91];
    const events = indices.map((index) =>
      makeEvent(index, { id: `event-${index}` }),
    );
    const outcomes = events.map((event) =>
      makeOutcome(event, [makeMetric(5), makeMetric(20)]),
    );
    const results = new ResearchService().calculateGroups(
      config({ sampleMode: "non_overlapping", windows: [20] }),
      source(events, outcomes),
    );
    assert.deepEqual(
      results[0]?.sampleEventIds,
      ["event-0", "event-61"],
    );
  });
});

describe("Research trend as-of lookup", () => {
  it("uses the latest state on or before the trigger date", () => {
    const event = makeEvent(50, { id: "event-50" });
    const data = source([event], [
      makeOutcome(event, [makeMetric(5), makeMetric(20)]),
    ]);
    data.trends = [
      makeTrend("510300.SH", dateAt(40), "bullish", "pullback"),
      makeTrend("510300.SH", dateAt(60), "bearish", "weakening"),
    ];
    const result = new ResearchService().calculateGroups(
      config({ groupBy: ["direction", "phase"], windows: [20] }),
      data,
    )[0]!;
    assert.equal(result.groupValue, "bullish|pullback");
  });
});

describe("Research parameter isolation", () => {
  it("applies overrides without mutating global PatternConfig", () => {
    const before = structuredClone(PatternConfig);
    const custom = applyPatternOverrides(
      "MA_CONVERGENCE_BREAKOUT",
      {
        maxDeviation: 0.02,
        "trend.adxStrongThreshold": 30,
      },
    );
    assert.equal(custom.patterns.maConvergence.maxDeviation, 0.02);
    assert.equal(custom.trend.adxStrongThreshold, 30);
    assert.deepEqual(PatternConfig, before);
  });
});
