import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PatternEvent } from "../patterns/index.js";
import {
  OutcomeBatchService,
  OutcomeCalculationError,
  OutcomeConfig,
  OutcomeService,
  type OutcomeKline,
  type PatternOutcome,
} from "../outcomes/index.js";

const dateAt = (index: number): string =>
  new Date(Date.UTC(2024, 0, 1 + index))
    .toISOString()
    .slice(0, 10);

const makeEvent = (
  triggerIndex: number,
  overrides: Partial<PatternEvent> = {},
): PatternEvent => ({
  id: `event-${triggerIndex}`,
  code: "510300.SH",
  patternId: "MA_CONVERGENCE_BREAKOUT",
  period: "week",
  triggerDate: dateAt(triggerIndex),
  status: "expired",
  values: {},
  conditions: [],
  createdAt: "2026-12-09T00:00:00.000Z",
  ...overrides,
});

const makeKline = (
  index: number,
  overrides: Partial<OutcomeKline> = {},
): OutcomeKline => {
  const close = index === 0 ? 100 : 100 + index * 0.5;
  return {
    date: dateAt(index),
    open: close,
    high: close + 0.5,
    low: close - 0.5,
    close,
    volume: 1000,
    ...overrides,
  };
};

const makeKlines = (count: number): OutcomeKline[] =>
  Array.from({ length: count }, (_, index) => makeKline(index));

describe("Outcome configuration", () => {
  it("uses fixed windows and thresholds", () => {
    assert.deepEqual(OutcomeConfig.windows, [5, 10, 20, 40, 60]);
    assert.deepEqual(OutcomeConfig.gains, [0.03, 0.05, 0.1]);
    assert.deepEqual(OutcomeConfig.drawdowns, [-0.03, -0.05, -0.1]);
  });
});

describe("Outcome formulas", () => {
  const klines = makeKlines(61);
  klines[1] = makeKline(1, {
    open: 100,
    high: 103,
    low: 99,
    close: 101,
  });
  klines[2] = makeKline(2, {
    open: 101,
    high: 106,
    low: 95,
    close: 99,
  });
  klines[3] = makeKline(3, {
    open: 99,
    high: 102,
    low: 97,
    close: 102,
  });
  klines[4] = makeKline(4, {
    open: 102,
    high: 104,
    low: 98,
    close: 103,
  });
  klines[5] = makeKline(5, {
    open: 103,
    high: 106,
    low: 96,
    close: 106,
  });
  const service = new OutcomeService(
    () => new Date("2026-12-09T00:00:00.000Z"),
  );
  const outcome = service.calculate({
    patternEvent: makeEvent(0),
    dailyKlines: klines,
  });
  const metric5 = outcome.metrics.find((metric) => metric.window === 5)!;

  it("uses trigger close as base and starts from T+1", () => {
    assert.equal(outcome.basePrice, 100);
    assert.equal(outcome.metrics.length, 5);
    assert.equal(metric5.futureReturn, 106 / 100 - 1);
    assert.equal(metric5.maxFavorableExcursion, 106 / 100 - 1);
    assert.equal(metric5.maxAdverseExcursion, 95 / 100 - 1);
    assert.equal(metric5.maxHighDay, 2);
    assert.equal(metric5.minLowDay, 2);
  });

  it("calculates positive duration and threshold timing", () => {
    assert.equal(metric5.positiveDays, 4);
    assert.equal(metric5.positiveDayRatio, 4 / 5);
    assert.equal(metric5.gain3Reached, true);
    assert.equal(metric5.gain3Days, 1);
    assert.equal(metric5.gain5Reached, true);
    assert.equal(metric5.gain5Days, 2);
    assert.equal(metric5.gain10Reached, false);
    assert.equal(metric5.gain10Days, null);
  });

  it("calculates drawdown constraints", () => {
    assert.equal(metric5.withinDrawdown3Pct, false);
    assert.equal(metric5.withinDrawdown5Pct, true);
    assert.equal(metric5.withinDrawdown10Pct, true);
  });

  it("applies sustained uptrend thresholds by window", () => {
    assert.equal(metric5.label, "positive");
    assert.equal(
      outcome.metrics.find((metric) => metric.window === 20)?.label,
      "sustained_uptrend",
    );
    assert.equal(
      outcome.metrics.find((metric) => metric.window === 40)?.label,
      "sustained_uptrend",
    );
    assert.equal(
      outcome.metrics.find((metric) => metric.window === 60)?.label,
      "sustained_uptrend",
    );
  });

  it("sets timestamps and traceable event metadata", () => {
    assert.equal(outcome.patternEventId, "event-0");
    assert.equal(outcome.code, "510300.SH");
    assert.equal(outcome.patternId, "MA_CONVERGENCE_BREAKOUT");
    assert.equal(outcome.triggerDate, dateAt(0));
    assert.equal(outcome.createdAt, "2026-12-09T00:00:00.000Z");
    assert.equal(outcome.updatedAt, outcome.createdAt);
  });
});

describe("Outcome labels", () => {
  const service = new OutcomeService();
  const labelFor = (future: OutcomeKline[]) =>
    service.calculate({
      patternEvent: makeEvent(0),
      dailyKlines: [makeKline(0), ...future],
    }).metrics[0]!.label;

  it("distinguishes negative and sideways", () => {
    const negative = Array.from({ length: 5 }, (_, index) =>
      makeKline(index + 1, {
        open: 96,
        high: 101,
        low: 94,
        close: 95,
      }),
    );
    assert.equal(labelFor(negative), "negative");

    const sideways = Array.from({ length: 5 }, (_, index) =>
      makeKline(index + 1, {
        open: 100,
        high: 104,
        low: 96,
        close: 100,
      }),
    );
    assert.equal(labelFor(sideways), "sideways");
  });

  it("marks incomplete windows insufficient without partial metrics", () => {
    const outcome = service.calculate({
      patternEvent: makeEvent(0),
      dailyKlines: makeKlines(5),
    });
    const metric5 = outcome.metrics.find((metric) => metric.window === 5)!;
    const metric10 = outcome.metrics.find((metric) => metric.window === 10)!;

    assert.equal(metric5.label, "insufficient");
    assert.equal(metric5.futureReturn, null);
    assert.equal(metric5.maxFavorableExcursion, null);
    assert.equal(metric5.gain3Reached, null);
    assert.equal(metric10.label, "insufficient");
  });

  it("handles right-censored events and missing Klines", () => {
    const klines = makeKlines(59).filter(
      (_, index) => index !== 7,
    );
    const outcome = service.calculate({
      patternEvent: makeEvent(55),
      dailyKlines: klines,
    });
    assert.equal(
      outcome.metrics.find((metric) => metric.window === 5)?.label,
      "insufficient",
    );
    assert.equal(outcome.patternEventId, "event-55");
  });
});

describe("Outcome overlap", () => {
  const klines = makeKlines(80);
  const service = new OutcomeService();

  it("records effective trading-day interval between same-pattern events", () => {
    const previous = makeEvent(0);
    const current = makeEvent(25);
    const outcome = service.calculate({
      patternEvent: current,
      dailyKlines: klines,
      previousSamePatternEvent: previous,
    });

    assert.equal(outcome.overlap.previousSamePatternTriggerDate, dateAt(0));
    assert.equal(outcome.overlap.daysSincePreviousSamePattern, 25);
    assert.equal(outcome.overlap.overlapsPreviousSamePattern20D, false);
    assert.equal(outcome.overlap.overlapsPreviousSamePattern60D, true);
  });

  it("keeps overlap fields empty for the first event", () => {
    const outcome = service.calculate({
      patternEvent: makeEvent(0),
      dailyKlines: klines,
    });
    assert.deepEqual(outcome.overlap, {
      previousSamePatternTriggerDate: null,
      daysSincePreviousSamePattern: null,
      overlapsPreviousSamePattern20D: false,
      overlapsPreviousSamePattern60D: false,
    });
  });
});

describe("Outcome validation", () => {
  const service = new OutcomeService();

  it("throws for missing trigger dates and invalid prices", () => {
    assert.throws(
      () =>
        service.calculate({
          patternEvent: makeEvent(100),
          dailyKlines: makeKlines(10),
        }),
      OutcomeCalculationError,
    );

    const invalid = makeKlines(10);
    invalid[5] = { ...invalid[5]!, high: 1, low: 2 };
    assert.throws(
      () =>
        service.calculate({
          patternEvent: makeEvent(0),
          dailyKlines: invalid,
        }),
      OutcomeCalculationError,
    );
  });

  it("does not mutate the event or Klines", () => {
    const event = makeEvent(0);
    const klines = makeKlines(20);
    const eventSnapshot = structuredClone(event);
    const klineSnapshot = structuredClone(klines);
    service.calculate({ patternEvent: event, dailyKlines: klines });
    assert.deepEqual(event, eventSnapshot);
    assert.deepEqual(klines, klineSnapshot);
  });
});

describe("Outcome batch service", () => {
  it("calculates independently, persists results, and records failures", async () => {
    const persisted: PatternOutcome[] = [];
    const repository = {
      async upsert(outcome: PatternOutcome) {
        persisted.push(outcome);
        return outcome;
      },
    };
    const service = new OutcomeBatchService(
      new OutcomeService(
        () => new Date("2026-12-09T00:00:00.000Z"),
      ),
      repository as never,
    );
    const events = [
      makeEvent(0, { id: "event-a" }),
      makeEvent(3, { id: "event-b" }),
      makeEvent(0, {
        id: "event-missing-code",
        code: "MISSING.SH",
      }),
    ];
    const outcomes = await service.calculateByEvents({
      events,
      dailyKlinesByCode: new Map([
        ["510300.SH", makeKlines(80)],
      ]),
    });

    assert.equal(outcomes.length, 2);
    assert.equal(persisted.length, 2);
    assert.equal(service.failures.length, 1);
    assert.equal(
      service.failures[0]?.patternEventId,
      "event-missing-code",
    );
    assert.equal(
      outcomes.find((outcome) => outcome.patternEventId === "event-b")
        ?.overlap.daysSincePreviousSamePattern,
      3,
    );
  });
});
