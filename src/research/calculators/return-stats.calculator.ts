import type { OutcomeMetric } from "../../outcomes/index.js";
import type {
  ResearchReturnStats,
  ResearchSustainedStats,
  ResearchTargetStats,
} from "../types/index.js";
import { basicStats } from "./basic-stats.calculator.js";
import { wilsonInterval } from "./confidence-interval.calculator.js";

export const calculateReturnStats = (
  metrics: OutcomeMetric[],
): ResearchReturnStats => {
  const returns = metrics
    .map((metric) => metric.futureReturn)
    .filter((value): value is number => value !== null);
  const positiveCount = returns.filter((value) => value > 0).length;
  return {
    ...basicStats(returns),
    positiveRate:
      returns.length > 0 ? positiveCount / returns.length : null,
    positiveRateCI: wilsonInterval(positiveCount, returns.length),
  };
};

const labelRate = (count: number, total: number): number | null =>
  total > 0 ? count / total : null;

export const calculateSustainedStats = (
  metrics: OutcomeMetric[],
): ResearchSustainedStats => {
  const total = metrics.length;
  const sustained = metrics.filter(
    (metric) => metric.label === "sustained_uptrend",
  ).length;
  const positive = metrics.filter(
    (metric) => metric.label === "positive",
  ).length;
  const negative = metrics.filter(
    (metric) => metric.label === "negative",
  ).length;
  const sideways = metrics.filter(
    (metric) => metric.label === "sideways",
  ).length;
  return {
    count: sustained,
    rate: labelRate(sustained, total),
    rateCI: wilsonInterval(sustained, total),
    positiveCount: positive,
    positiveRate: labelRate(positive, total),
    negativeCount: negative,
    negativeRate: labelRate(negative, total),
    sidewaysCount: sideways,
    sidewaysRate: labelRate(sideways, total),
  };
};

const targetStats = (
  metrics: OutcomeMetric[],
  reached: (metric: OutcomeMetric) => boolean | null,
) => {
  const available = metrics.filter(
    (metric) => reached(metric) !== null,
  );
  const count = available.filter((metric) => reached(metric)).length;
  return {
    count,
    rate: available.length > 0 ? count / available.length : null,
    ci: wilsonInterval(count, available.length),
    missed: available.length - count,
  };
};

export const calculateTargetStats = (
  metrics: OutcomeMetric[],
): ResearchTargetStats => {
  const gain3 = targetStats(metrics, (metric) => metric.gain3Reached);
  const gain5 = targetStats(metrics, (metric) => metric.gain5Reached);
  const gain10 = targetStats(metrics, (metric) => metric.gain10Reached);
  return {
    gain3ReachedCount: gain3.count,
    gain3Rate: gain3.rate,
    gain3RateCI: gain3.ci,
    gain3MissedCount: gain3.missed,
    gain5ReachedCount: gain5.count,
    gain5Rate: gain5.rate,
    gain5RateCI: gain5.ci,
    gain5MissedCount: gain5.missed,
    gain10ReachedCount: gain10.count,
    gain10Rate: gain10.rate,
    gain10RateCI: gain10.ci,
    gain10MissedCount: gain10.missed,
  };
};
